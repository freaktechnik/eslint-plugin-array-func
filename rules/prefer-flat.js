/**
 * @license MIT
 * @author Martin Giger
 */

const
    firstElement = ([ first ]) => first,
    secondElement = ([
        , second,
    ]) => second,
    SINGLE_ARGUMENT = 1,
    CLOSING_PARENTHESIS = ")",
    // Expressions a member can be accessed on without wrapping them in parentheses.
    MEMBER_OBJECT_TYPES = new Set([
        "ArrayExpression",
        "CallExpression",
        "Identifier",
        "MemberExpression",
        "ThisExpression",
    ]),
    getObjectText = (sourceCode, node) => {
        const text = sourceCode.getText(node);
        return MEMBER_OBJECT_TYPES.has(node.type) ? text : `(${text})`;
    };

export default {
    meta: {
        docs: {
            description: "Prefer using .flat() over concatenating to flatten an array.",
            recommended: true,
        },
        schema: [],
        fixable: "code",
        type: "suggestion",
        messages: {
            preferFlat: "Use flat to flatten an array",
        },
        languages: [ "js/js" ],
    },
    create(context) {
        return {
            'CallExpression[callee.type="MemberExpression"][callee.property.name="concat"][callee.object.type="ArrayExpression"][callee.object.elements.length=0] > SpreadElement'(node) {
                const isFirstSpread = node.parent.arguments.find(({ type }) => type === "SpreadElement") === node;
                if(!isFirstSpread) {
                    return;
                }
                node = node.parent;
                context.report({
                    node,
                    messageId: "preferFlat",
                    fix(fixer) {
                        const { sourceCode } = context;
                        if(node.arguments.length > SINGLE_ARGUMENT) {
                            const openingParenthesis = sourceCode.getTokenAfter(node.callee, ({ value }) => value === "("),
                                [
                                    , start,
                                ] = openingParenthesis.range,
                                [
                                    , end,
                                ] = node.range;
                            return fixer.replaceText(node, `[${sourceCode.text.slice(start, end - CLOSING_PARENTHESIS.length)}].flat()`);
                        }
                        //TODO could be an iterable, so Array.from may be needed.
                        return fixer.replaceText(node, `${getObjectText(sourceCode, firstElement(node.arguments).argument)}.flat()`);
                    },
                });
            },
            // eslint-disable-next-line no-secrets/no-secrets
            'CallExpression[callee.type="MemberExpression"][callee.property.name="reduce"][arguments.length=2][arguments.1.type=ArrayExpression][arguments.1.elements.length=0] > *:function[params.length=2][params.0.type=Identifier][params.1.type=Identifier] > CallExpression[callee.type="MemberExpression"][callee.property.name="concat"][arguments.length=1][arguments.0.type=Identifier]'(node) {
                const reduceCallbackParameters = node.parent.params;

                // arr.reducer((a, b) => a.concat(b), [])
                // "concat" function must be called on "a" and concat argument must be "b".
                if(
                    firstElement(node.arguments).name === secondElement(reduceCallbackParameters).name &&
                    node.callee.object.name === firstElement(reduceCallbackParameters).name
                ) {
                    context.report({
                        node: node.parent.parent,
                        messageId: "preferFlat",
                        fix(fixer) {
                            const { sourceCode } = context;
                            return fixer.replaceText(node.parent.parent, `${getObjectText(sourceCode, node.parent.parent.callee.object)}.flat()`);
                        },
                    });
                }
            },
        };
    },
};
