/** Shared feature behavior belongs to model/. Platform-only interaction state belongs to presentation/. */
const filenameOf = (context) => (context.filename ?? context.getFilename()).replaceAll('\\', '/');
const propertyName = (node) =>
  node.computed ? node.key?.value : (node.key?.name ?? node.key?.value);
const memberName = (node) => (node.computed ? node.property?.value : node.property?.name);

function serviceImport(source, imported, specifierType, presentation) {
  return (
    (source === 'effect/ui' &&
      (['Command', 'Query', 'Subscription'].includes(imported) ||
        specifierType !== 'ImportSpecifier' ||
        (!presentation && imported === 'UiSchema'))) ||
    (source === 'effect' &&
      (['Effect', 'Context', 'Layer'].includes(imported) ||
        specifierType !== 'ImportSpecifier' ||
        (!presentation && imported === 'Schema'))) ||
    /^effect\/ui\/(?:Command|Query|Subscription)$/u.test(source) ||
    /^effect\/(?:Effect|Context|Layer)$/u.test(source) ||
    (!presentation && ['effect/Schema', 'effect/ui/UiSchema'].includes(source)) ||
    /^@repo\/[^/]+\/commands\//u.test(source) ||
    source === '@repo/sync/ui/client'
  );
}

export default {
  meta: { name: 'repo-features' },
  rules: {
    'shared-routes': {
      meta: {
        type: 'problem',
        schema: [],
        messages: {
          shared:
            'Application route schemas belong in packages/application/ui/routes.ts. Platform apps supply their router host and rendering.',
        },
      },
      create(context) {
        const filename = filenameOf(context);
        if (
          !/\/apps\/[^/]+\//u.test(filename) ||
          /\.(?:test|spec)\.[cm]?[jt]sx?$/u.test(filename)
        ) {
          return {};
        }
        const routes = new Set();
        const namespaces = new Set();
        const factories = new Set();
        const routeObject = (node) =>
          (node.type === 'Identifier' && routes.has(node.name)) ||
          (node.type === 'MemberExpression' &&
            memberName(node) === 'Route' &&
            namespaces.has(node.object.name));
        return {
          ImportDeclaration(node) {
            const source = node.source.value;
            for (const specifier of node.specifiers) {
              const imported = specifier.imported?.name ?? specifier.imported?.value;
              if (source === 'effect/ui' && imported === 'Route') {
                routes.add(specifier.local.name);
              }
              if (source === 'effect/ui' && specifier.type === 'ImportNamespaceSpecifier') {
                namespaces.add(specifier.local.name);
              }
              if (source === 'effect/ui/Route') {
                if (imported === 'union') {
                  factories.add(specifier.local.name);
                } else {
                  routes.add(specifier.local.name);
                }
              }
            }
          },
          CallExpression(node) {
            const { callee } = node;
            if (
              (callee.type === 'MemberExpression' &&
                memberName(callee) === 'union' &&
                routeObject(callee.object)) ||
              (callee.type === 'Identifier' && factories.has(callee.name))
            ) {
              context.report({ node, messageId: 'shared' });
            }
          },
        };
      },
    },

    'shared-logic': {
      meta: {
        type: 'problem',
        schema: [],
        messages: {
          behavior:
            'Feature Models, Messages, queries, commands and updates belong in model/. Import its Definition and Logic into both platform views. Platform-only interaction components belong in presentation/.',
          service:
            'Feature Commands, queries and service implementations belong in model/ or a package. Platform views render data and send Messages; host commands remain platform-owned.',
        },
      },
      create(context) {
        const filename = filenameOf(context);
        const feature = /\/features\/([^/]+)\/(web|native)\/(.*)/u.exec(filename);
        if (!feature || /\.(?:test|spec)\.[cm]?[jt]sx?$/u.test(filename)) {
          return {};
        }
        const presentation = feature[3].startsWith('presentation/');
        const shared = new Set();
        const namespaces = new Set();
        const factories = new Set();
        const builders = new Set();
        const importedCore = new Map();
        const report = (node, messageId = 'behavior') => context.report({ node, messageId });
        const sharedOrigin = (node) => {
          if (node?.type === 'Identifier') {
            return shared.has(node.name);
          }
          if (node?.type === 'MemberExpression') {
            return sharedOrigin(node.object);
          }
          if (node?.type === 'CallExpression') {
            return sharedOrigin(node.callee);
          }
          return false;
        };
        const componentCall = (node) =>
          node?.type === 'CallExpression' &&
          ((node.callee.type === 'Identifier' && factories.has(node.callee.name)) ||
            (node.callee.type === 'MemberExpression' &&
              memberName(node.callee) === 'component' &&
              node.callee.object.type === 'Identifier' &&
              namespaces.has(node.callee.object.name)));
        const sharedSlots = (node, allowed) => {
          if (sharedOrigin(node)) {
            return;
          }
          if (node?.type !== 'ObjectExpression') {
            report(node);
            return;
          }
          let inherited = false;
          for (const property of node.properties) {
            if (property.type === 'SpreadElement') {
              if (sharedOrigin(property.argument)) {
                inherited = true;
              } else {
                report(property);
              }
            } else if (!allowed.includes(propertyName(property))) {
              report(property);
            }
          }
          if (!inherited) {
            report(node);
          }
        };
        return {
          ImportDeclaration(node) {
            if (node.importKind === 'type') {
              return;
            }
            const source = node.source.value;
            for (const specifier of node.specifiers) {
              if (specifier.importKind === 'type') {
                continue;
              }
              const imported = specifier.imported?.name ?? specifier.imported?.value;
              if (source.startsWith(`@features/${feature[1]}/model/`)) {
                shared.add(specifier.local.name);
              }
              if (
                (source === 'effect/ui/html' && imported === 'Html') ||
                (source === '@effect/ui-native/Native' &&
                  specifier.type === 'ImportNamespaceSpecifier')
              ) {
                namespaces.add(specifier.local.name);
              }
              if (source === '@effect/ui-native/Native' && imported === 'component') {
                factories.add(specifier.local.name);
              }
              if (source === 'effect/ui' && imported === 'Component') {
                importedCore.set(specifier.local.name, imported);
              }
              if (serviceImport(source, imported, specifier.type, presentation)) {
                report(specifier, 'service');
              }
            }
          },
          VariableDeclarator(node) {
            if (node.id.type === 'Identifier' && componentCall(node.init)) {
              builders.add(node.id.name);
            }
          },
          CallExpression(node) {
            if (presentation) {
              return;
            }
            if (componentCall(node)) {
              sharedSlots(node.arguments[0], ['reads']);
            }
            const { callee } = node;
            if (callee.type !== 'MemberExpression') {
              return;
            }
            if (
              memberName(callee) === 'define' &&
              callee.object.type === 'Identifier' &&
              importedCore.has(callee.object.name)
            ) {
              report(node);
            }
            if (
              memberName(callee) === 'make' &&
              (componentCall(callee.object) ||
                (callee.object.type === 'Identifier' && builders.has(callee.object.name)))
            ) {
              sharedSlots(node.arguments[0], ['view']);
            }
          },
        };
      },
    },
  },
};
