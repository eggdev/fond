import { writeHelp } from "@/cli-command-surface";
import type { RunFondCliOptions } from "@/cli";

type CommandArgs = readonly string[];

type CommandHandler = (args: CommandArgs) => Promise<void>;

export interface FondCliCommandHandlers {
  readonly setupBootstrap: CommandHandler;
  readonly setupStatus: CommandHandler;
  readonly recipesCreate: CommandHandler;
  readonly recipesList: CommandHandler;
  readonly recipesShow: CommandHandler;
  readonly recipesCook: CommandHandler;
  readonly recipesCheck: CommandHandler;
  readonly pantryList: CommandHandler;
  readonly pantryCookEntry: CommandHandler;
  readonly pantryCookInspect: CommandHandler;
  readonly pantryCookHandoff: CommandHandler;
  readonly pantryCookWhy: (name: string) => Promise<void>;
  readonly pantryCookableList: CommandHandler;
  readonly pantryCookableBrief: CommandHandler;
  readonly pantryCookableSeed: CommandHandler;
  readonly pantryCookableSeedWhy: CommandHandler;
  readonly pantryCookableHandoff: CommandHandler;
  readonly pantryCookableReadiness: CommandHandler;
  readonly pantryCookableInspection: CommandHandler;
  readonly pantryCookableStatus: CommandHandler;
  readonly pantryCookableStatusWhy: CommandHandler;
  readonly pantryCookableStatusNext: CommandHandler;
  readonly pantryCookableStatusGuide: CommandHandler;
  readonly pantryCookableStatusEntry: CommandHandler;
  readonly pantryCookableWhy: (name: string) => Promise<void>;
  readonly pantryAdd: CommandHandler;
  readonly pantryUse: (name: string) => Promise<void>;
  readonly pantryDiscard: (name: string) => Promise<void>;
  readonly pantryRemove: (name: string) => Promise<void>;
}

const isHelp = (value: string | undefined) => value === "--help" || value === "-h";

const routePantryCook = async (
  args: CommandArgs,
  handlers: FondCliCommandHandlers,
  options: RunFondCliOptions,
) => {
  const [cookCommand, ...cookRest] = args;

  if (cookCommand === undefined || cookCommand.startsWith("--")) {
    await handlers.pantryCookEntry(args);
    return 0;
  }

  if (cookCommand === "inspect") {
    await handlers.pantryCookInspect(cookRest);
    return 0;
  }

  if (cookCommand === "handoff") {
    await handlers.pantryCookHandoff(cookRest);
    return 0;
  }

  if (cookCommand === "why") {
    await handlers.pantryCookWhy(cookRest.join(" "));
    return 0;
  }

  options.stderr(`Unknown pantry cook command: ${cookCommand}`);
  writeHelp(options.stderr);
  return 1;
};

const routeLegacyPantryCookable = async (args: CommandArgs, handlers: FondCliCommandHandlers) => {
  const [legacyCommand, legacySubcommand, ...legacyRest] = args;

  if (legacyCommand === "why") {
    await handlers.pantryCookableWhy(args.slice(1).join(" "));
  } else if (legacyCommand === "brief") {
    await handlers.pantryCookableBrief(args.slice(1));
  } else if (legacyCommand === "handoff") {
    await handlers.pantryCookableHandoff(args.slice(1));
  } else if (legacyCommand === "ready") {
    if (legacySubcommand === "inspect") {
      await handlers.pantryCookableInspection(legacyRest);
    } else {
      await handlers.pantryCookableReadiness(args.slice(1));
    }
  } else if (legacyCommand === "status") {
    if (legacySubcommand === "why") {
      await handlers.pantryCookableStatusWhy(legacyRest);
    } else if (legacySubcommand === "next") {
      await handlers.pantryCookableStatusNext(legacyRest);
    } else if (legacySubcommand === "guide") {
      await handlers.pantryCookableStatusGuide(legacyRest);
    } else if (legacySubcommand === "entry") {
      await handlers.pantryCookableStatusEntry(legacyRest);
    } else {
      await handlers.pantryCookableStatus(args.slice(1));
    }
  } else if (legacyCommand === "seed") {
    if (legacySubcommand === "why") {
      await handlers.pantryCookableSeedWhy(legacyRest);
    } else {
      await handlers.pantryCookableSeed(args.slice(1));
    }
  } else {
    await handlers.pantryCookableList(args);
  }
};

export const routeFondCli = async (
  options: RunFondCliOptions,
  handlers: FondCliCommandHandlers,
) => {
  const [command, subcommand, ...rest] = options.argv;

  try {
    if (command === undefined || isHelp(command)) {
      writeHelp(options.stdout);
      return 0;
    }

    if (command === "setup") {
      if (isHelp(subcommand)) {
        writeHelp(options.stdout);
        return 0;
      }
      if (subcommand === "bootstrap") {
        await handlers.setupBootstrap(rest);
        return 0;
      }
      if (subcommand === "status") {
        await handlers.setupStatus(rest);
        return 0;
      }
      options.stderr(`Unknown setup command: ${subcommand ?? ""}`);
      writeHelp(options.stderr);
      return 1;
    }

    if (command === "recipes") {
      if (isHelp(subcommand)) {
        writeHelp(options.stdout);
        return 0;
      }
      if (subcommand === "create") {
        await handlers.recipesCreate(rest);
        return 0;
      }
      if (subcommand === "list") {
        await handlers.recipesList(rest);
        return 0;
      }
      if (subcommand === "show") {
        await handlers.recipesShow(rest);
        return 0;
      }
      if (subcommand === "cook") {
        await handlers.recipesCook(rest);
        return 0;
      }
      if (subcommand === "check") {
        await handlers.recipesCheck(rest);
        return 0;
      }
      options.stderr(`Unknown recipes command: ${subcommand ?? ""}`);
      writeHelp(options.stderr);
      return 1;
    }

    if (command !== "pantry") {
      options.stderr(`Unknown command: ${command}`);
      writeHelp(options.stderr);
      return 1;
    }

    if (isHelp(subcommand)) {
      writeHelp(options.stdout);
      return 0;
    }

    if (subcommand === undefined || subcommand === "list" || subcommand.startsWith("--")) {
      const listArgs =
        subcommand === undefined ? rest : subcommand === "list" ? rest : [subcommand, ...rest];
      await handlers.pantryList(listArgs);
      return 0;
    }

    if (subcommand === "cook") {
      return await routePantryCook(rest, handlers, options);
    }

    if (subcommand === "cookable") {
      await routeLegacyPantryCookable(rest, handlers);
      return 0;
    }

    if (subcommand === "add") {
      await handlers.pantryAdd(rest);
      return 0;
    }

    if (subcommand === "use") {
      await handlers.pantryUse(rest.join(" "));
      return 0;
    }

    if (subcommand === "discard") {
      await handlers.pantryDiscard(rest.join(" "));
      return 0;
    }

    if (subcommand === "remove") {
      await handlers.pantryRemove(rest.join(" "));
      return 0;
    }

    options.stderr(`Unknown pantry command: ${subcommand}`);
    writeHelp(options.stderr);
    return 1;
  } catch (error) {
    options.stderr(error instanceof Error ? error.message : String(error));
    return 1;
  }
};
