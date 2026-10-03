// @ts-check

/** @type {import('eslint').ESLint.Plugin} */
const designSystemPlugin = {
  meta: {
    name: 'eslint-plugin-design-system',
    version: '1.0.0',
  },
  rules: {
    'no-arbitrary-tailwind': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow arbitrary Tailwind sizing/spacing bracket syntax (e.g. text-[13px], p-[15px], rounded-[28px])',
        },
        schema: [],
        messages: {
          noArbitrary:
            'Arbitrary Tailwind sizing/spacing value "{{value}}" is forbidden. Use standard design token utilities (e.g. type-caption, rounded-xl, h-11) instead.',
        },
      },
      create(context) {
        const arbitrarySizingRegex =
          /\b(?:text|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|w|h|min-w|max-w|min-h|max-h|gap|gap-x|gap-y|top|bottom|left|right|rounded|border)-\[\d+[^\]]*\]/g;

        function checkString(value, node) {
          if (typeof value !== 'string') return;
          const matches = value.match(arbitrarySizingRegex);
          if (matches) {
            for (const match of matches) {
              context.report({
                node,
                messageId: 'noArbitrary',
                data: { value: match },
              });
            }
          }
        }

        return {
          JSXAttribute(node) {
            if (node.name && (node.name.name === 'className' || node.name.name === 'class')) {
              if (node.value && node.value.type === 'Literal') {
                checkString(node.value.value, node.value);
              } else if (
                node.value &&
                node.value.type === 'JSXExpressionContainer' &&
                node.value.expression
              ) {
                if (node.value.expression.type === 'Literal') {
                  checkString(node.value.expression.value, node.value.expression);
                } else if (node.value.expression.type === 'TemplateLiteral') {
                  for (const quasi of node.value.expression.quasis) {
                    checkString(quasi.value.raw, quasi);
                  }
                }
              }
            }
          },
        };
      },
    },

    'no-inline-sizing': {
      meta: {
        type: 'problem',
        docs: {
          description: 'Disallow inline style sizing props (width, height, margin, padding, fontSize)',
        },
        schema: [],
        messages: {
          noInlineSize:
            'Inline style sizing property "{{prop}}" is forbidden. Use design token layout primitives or classes.',
        },
      },
      create(context) {
        const forbiddenProps = new Set([
          'width',
          'height',
          'minWidth',
          'maxWidth',
          'minHeight',
          'maxHeight',
          'margin',
          'marginTop',
          'marginBottom',
          'marginLeft',
          'marginRight',
          'padding',
          'paddingTop',
          'paddingBottom',
          'paddingLeft',
          'paddingRight',
          'fontSize',
        ]);

        return {
          JSXAttribute(node) {
            if (
              node.name &&
              node.name.name === 'style' &&
              node.value &&
              node.value.type === 'JSXExpressionContainer' &&
              node.value.expression &&
              node.value.expression.type === 'ObjectExpression'
            ) {
              for (const prop of node.value.expression.properties) {
                if (prop.type === 'Property' && prop.key) {
                  const propName = prop.key.name || prop.key.value;
                  // Allow dynamic virtualizer measurement translateY / height transforms
                  if (
                    forbiddenProps.has(propName) &&
                    prop.value &&
                    prop.value.type === 'Literal'
                  ) {
                    context.report({
                      node: prop,
                      messageId: 'noInlineSize',
                      data: { prop: propName },
                    });
                  }
                }
              }
            }
          },
        };
      },
    },
  },
};

export default designSystemPlugin;
