/**
 * Mechanical Effect and Effect UI coding trait rules.
 * See .agents/traits/ and .clutch/effect-traits.yaml.
 */

const filenameOf = (context) => (context.filename ?? context.getFilename()).replaceAll('\\', '/');

const isProductFile = (filename) => /\/(?:apps|features|packages)\//u.test(filename);

const isUiViewFile = (filename) =>
  /\/(?:apps\/(?:web|native)|features\/[^/]+\/(?:web|native)|packages\/design-system\/ui\/(?:web|native))\//u.test(
    filename,
  );

const shadowedEffectModules = new Set([
  'Array',
  'Record',
  'String',
  'Number',
  'Boolean',
  'BigInt',
  'Symbol',
  'Function',
  'Error',
  'RegExp',
  'Map',
  'Set',
]);

const nativeArrayStatics = new Set(['isArray', 'from', 'of']);

const effectGuardedTags = new Set(['Success', 'Failure', 'Some', 'None', 'Initial', 'Waiting']);

const arrayReturningMethods = new Set([
  'filter',
  'map',
  'flatMap',
  'slice',
  'concat',
  'split',
  'toSorted',
  'toReversed',
  'toSpliced',
  'flat',
]);

const objectArrayStatics = new Set(['keys', 'values', 'entries']);

function memberName(node) {
  if (!node?.computed) {
    return node?.property?.name ?? null;
  }
  return node.property?.type === 'Literal' ? node.property.value : null;
}

function propertyKeyName(node) {
  if (!node?.computed) {
    return node?.key?.name ?? node?.key?.value ?? null;
  }
  return node.key?.type === 'Literal' ? node.key.value : null;
}

const isEmptyViewBranch = (node) =>
  (node.type === 'Literal' && (node.value === null || node.value === false)) ||
  (node.type === 'Identifier' && node.name === 'undefined');

const isKnownArrayExpression = (node) => {
  if (!node) {
    return false;
  }
  if (node.type === 'ArrayExpression') {
    return true;
  }
  if (node.type !== 'CallExpression' || node.callee.type !== 'MemberExpression') {
    return false;
  }
  const method = memberName(node.callee);
  if (arrayReturningMethods.has(method)) {
    return true;
  }
  if (
    node.callee.object.type === 'Identifier' &&
    node.callee.object.name === 'Object' &&
    objectArrayStatics.has(method)
  ) {
    return true;
  }
  if (
    node.callee.object.type === 'MemberExpression' &&
    node.callee.object.object.type === 'Identifier' &&
    node.callee.object.object.name === 'globalThis' &&
    memberName(node.callee.object) === 'Array' &&
    nativeArrayStatics.has(method)
  ) {
    return true;
  }
  return false;
};

const isZero = (expr) => expr.type === 'Literal' && expr.value === 0;

const isLengthOfArray = (expr) =>
  expr.type === 'MemberExpression' &&
  memberName(expr) === 'length' &&
  isKnownArrayExpression(expr.object);

const isDsPlatformFile = (filename) =>
  /\/packages\/design-system\/ui\/(?:web|native)\//u.test(filename);

const isViewHelperFn = (fn, sourceCode, inDsPlatform) => {
  if (inDsPlatform) {
    return true;
  }
  const first = fn.params?.[0];
  if (!first) {
    return false;
  }
  const target = first.type === 'AssignmentPattern' ? first.left : first;
  if (target.type === 'Identifier' && (target.name === 'h' || target.name === '_h')) {
    return true;
  }
  if (target.typeAnnotation) {
    const typeText = sourceCode.getText(target.typeAnnotation);
    if (/\b(?:Html\.H|Native\.H|ThemedH)\b/u.test(typeText)) {
      return true;
    }
  }
  return false;
};

export const effectTraitRules = {
  'no-switch': {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        switch:
          'Dispatch on unions with `$match`, `Match.tagsExhaustive`, or a typed handler record instead of `switch`. See .agents/traits/dispatch-unions-exhaustively.md.',
      },
    },
    create(context) {
      if (!isProductFile(filenameOf(context))) {
        return {};
      }
      return {
        SwitchStatement(node) {
          context.report({ node, messageId: 'switch' });
        },
      };
    },
  },

  'use-null-for-stateless-model': {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        emptyStruct:
          'Stateless Effect UI components use `model: Schema.Null` and `init: () => null`, not `Schema.Struct({})`. See .agents/traits/use-null-for-a-model-without-state.md.',
      },
    },
    create(context) {
      if (!isProductFile(filenameOf(context))) {
        return {};
      }
      return {
        Property(node) {
          if (propertyKeyName(node) !== 'model') {
            return;
          }
          const { value } = node;
          if (
            value?.type === 'CallExpression' &&
            value.callee.type === 'MemberExpression' &&
            value.callee.object.type === 'Identifier' &&
            value.callee.object.name === 'Schema' &&
            memberName(value.callee) === 'Struct' &&
            value.arguments.length === 1 &&
            value.arguments[0].type === 'ObjectExpression' &&
            value.arguments[0].properties.length === 0
          ) {
            context.report({ node: value, messageId: 'emptyStruct' });
          }
        },
      };
    },
  },

  'keep-effect-import-names': {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        aliased:
          'Keep Effect import `{{name}}` unaliased; qualify the native counterpart with `globalThis.{{name}}`. See .agents/traits/keep-effect-import-names.md.',
        globalRecord:
          'Qualify the native `Record` utility type as `globalThis.Record<...>` so `Record` always refers to Effect. See .agents/traits/keep-effect-import-names.md.',
        globalArray:
          'Qualify native `Array.{{method}}` as `globalThis.Array.{{method}}` so `Array` always refers to Effect. See .agents/traits/keep-effect-import-names.md.',
      },
    },
    create(context) {
      if (!isProductFile(filenameOf(context))) {
        return {};
      }
      const importedEffect = new Set();
      const localTypes = new Set();
      return {
        ImportDeclaration(node) {
          if (node.source.value !== 'effect') {
            return;
          }
          for (const specifier of node.specifiers) {
            if (specifier.type !== 'ImportSpecifier') {
              continue;
            }
            const imported = specifier.imported?.name;
            const local = specifier.local?.name;
            if (shadowedEffectModules.has(imported)) {
              importedEffect.add(local);
              if (local !== imported) {
                context.report({ node: specifier, messageId: 'aliased', data: { name: imported } });
              }
            }
          }
        },
        TSTypeAliasDeclaration(node) {
          if (node.id?.type === 'Identifier') {
            localTypes.add(node.id.name);
          }
        },
        TSTypeReference(node) {
          if (
            node.typeName.type === 'Identifier' &&
            node.typeName.name === 'Record' &&
            !localTypes.has('Record') &&
            !importedEffect.has('Record')
          ) {
            context.report({ node, messageId: 'globalRecord' });
          }
        },
        MemberExpression(node) {
          if (
            node.object.type === 'Identifier' &&
            node.object.name === 'Array' &&
            !importedEffect.has('Array')
          ) {
            const method = memberName(node);
            if (nativeArrayStatics.has(method)) {
              context.report({ node, messageId: 'globalArray', data: { method } });
            }
          }
        },
      };
    },
  },

  'evolve-model-fields': {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        namespace:
          'Import `evolve` by name from `effect/ui/UiStruct` instead of calling `UiStruct.evolve`. See .agents/traits/evolve-model-fields.md.',
        spread:
          'Update Model fields with `$.evolve(...)` instead of spreading `$.model`. See .agents/traits/evolve-model-fields.md.',
      },
    },
    create(context) {
      if (!isProductFile(filenameOf(context))) {
        return {};
      }
      return {
        CallExpression(node) {
          if (
            node.callee.type === 'MemberExpression' &&
            node.callee.object.type === 'Identifier' &&
            node.callee.object.name === 'UiStruct' &&
            memberName(node.callee) === 'evolve'
          ) {
            context.report({ node: node.callee, messageId: 'namespace' });
          }
        },
        ObjectExpression(node) {
          for (const prop of node.properties) {
            if (
              prop.type === 'SpreadElement' &&
              prop.argument.type === 'MemberExpression' &&
              prop.argument.object.type === 'Identifier' &&
              prop.argument.object.name === '$' &&
              memberName(prop.argument) === 'model'
            ) {
              context.report({ node: prop, messageId: 'spread' });
            }
          }
        },
      };
    },
  },

  'render-optional-children-with-and': {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        ternary:
          'Render an optional child with `condition && child` instead of a ternary returning `null`, `undefined`, or `false`. See .agents/traits/render-optional-children-with-and.md.',
      },
    },
    create(context) {
      if (!isUiViewFile(filenameOf(context))) {
        return {};
      }
      return {
        CallExpression(node) {
          if (node.callee.type !== 'MemberExpression' || memberName(node.callee) !== 'children') {
            return;
          }
          for (const arg of node.arguments) {
            if (
              arg.type === 'ConditionalExpression' &&
              (isEmptyViewBranch(arg.consequent) || isEmptyViewBranch(arg.alternate))
            ) {
              context.report({ node: arg, messageId: 'ternary' });
            }
          }
        },
      };
    },
  },

  'prefer-union-variant-guards': {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        guard:
          'Use the Effect union guard (such as `Result.isSuccess`, `AsyncResult.isFailure`, `Option.isSome`, or `Exit.isSuccess`) instead of comparing `._tag` to `{{tag}}`. See .agents/traits/prefer-union-variant-guards.md.',
      },
    },
    create(context) {
      if (!isProductFile(filenameOf(context))) {
        return {};
      }
      return {
        BinaryExpression(node) {
          if (node.operator !== '===' && node.operator !== '!==') {
            return;
          }
          const checkPair = (member, literal) => {
            if (
              member.type === 'MemberExpression' &&
              memberName(member) === '_tag' &&
              literal.type === 'Literal' &&
              typeof literal.value === 'string' &&
              effectGuardedTags.has(literal.value)
            ) {
              context.report({ node, messageId: 'guard', data: { tag: literal.value } });
            }
          };
          checkPair(node.left, node.right);
          checkPair(node.right, node.left);
        },
      };
    },
  },

  'prefer-effect-array-helpers': {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        emptiness:
          'Use `Array.isReadonlyArrayEmpty` or `Array.isReadonlyArrayNonEmpty` instead of checking `.length` against `0` on an array expression. See .agents/traits/prefer-effect-array-helpers.md.',
      },
    },
    create(context) {
      const filename = filenameOf(context);
      if (!isProductFile(filename) || /\/apps\/local-ci\//u.test(filename)) {
        return {};
      }
      return {
        BinaryExpression(node) {
          if (
            (['===', '!==', '>'].includes(node.operator) &&
              isLengthOfArray(node.left) &&
              isZero(node.right)) ||
            (['===', '!==', '<'].includes(node.operator) &&
              isZero(node.left) &&
              isLengthOfArray(node.right))
          ) {
            context.report({ node, messageId: 'emptiness' });
          }
        },
      };
    },
  },

  'pascal-case-components-only': {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        pascalHelper:
          'Name stateless view helper `{{name}}` in lowerCamelCase; reserve PascalCase for `Component.make` / `Component.define` components. See .agents/traits/reserve-pascal-case-for-components.md.',
      },
    },
    create(context) {
      const filename = filenameOf(context);
      if (!isProductFile(filename)) {
        return {};
      }
      const inDsPlatform = isDsPlatformFile(filename);
      const { sourceCode } = context;
      return {
        FunctionDeclaration(node) {
          const name = node.id?.name;
          if (name && /^[A-Z]/u.test(name) && isViewHelperFn(node, sourceCode, inDsPlatform)) {
            context.report({ node: node.id, messageId: 'pascalHelper', data: { name } });
          }
        },
        VariableDeclarator(node) {
          if (
            node.id.type === 'Identifier' &&
            /^[A-Z]/u.test(node.id.name) &&
            !/^[A-Z0-9_]+$/u.test(node.id.name) &&
            (node.init?.type === 'ArrowFunctionExpression' ||
              node.init?.type === 'FunctionExpression') &&
            isViewHelperFn(node.init, sourceCode, inDsPlatform)
          ) {
            context.report({
              node: node.id,
              messageId: 'pascalHelper',
              data: { name: node.id.name },
            });
          }
        },
      };
    },
  },
};
