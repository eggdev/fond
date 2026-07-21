import GRDB

enum Migrations {
    static var migrator: DatabaseMigrator {
        var migrator = DatabaseMigrator()
        migrator.registerMigration("v1") { db in
            try db.create(table: "settings") { table in
                table.primaryKey("key", .text)
                table.column("value", .blob).notNull()
            }

            try db.create(table: "meals") { table in
                table.primaryKey("id", .text)
                table.column("consumedAt", .datetime).notNull()
                table.column("localDay", .text).notNull().indexed()
                table.column("mode", .text).notNull()
                table.column("state", .text).notNull()
                table.column("rangeLower", .double)
                table.column("rangeUpper", .double)
                table.column("imageRelativePath", .text)
                table.column("analysisSchemaVersion", .integer)
                table.column("confirmedAt", .datetime)
            }

            try db.create(table: "mealItems") { table in
                table.primaryKey("id", .text)
                table.column("mealId", .text).notNull().indexed().references("meals", onDelete: .cascade)
                table.column("position", .integer).notNull()
                table.column("name", .text).notNull()
                table.column("amount", .double).notNull().check { $0 >= 0 }
                table.column("unit", .text).notNull()
                table.column("calories", .double).notNull().check { $0 >= 0 }
                table.column("proteinGrams", .double)
                table.column("carbohydrateGrams", .double)
                table.column("fatGrams", .double)
                table.column("confidence", .text).notNull()
            }

            try db.create(table: "healthObservations") { table in
                table.primaryKey("id", .text)
                table.column("metric", .text).notNull().indexed()
                table.column("startAt", .datetime).notNull()
                table.column("endAt", .datetime).notNull()
                table.column("value", .double).notNull()
                table.column("unit", .text).notNull()
                table.column("sourceBundle", .text).notNull()
                table.column("localDay", .text).notNull().indexed()
            }

            try db.create(table: "healthSyncAnchors") { table in
                table.primaryKey("metric", .text)
                table.column("archive", .blob).notNull()
            }

            try db.create(table: "dayCompleteness") { table in
                table.primaryKey("localDay", .text)
                table.column("isComplete", .boolean).notNull()
                table.column("markedAt", .datetime).notNull()
            }

            try db.create(table: "dailyTargets") { table in
                table.primaryKey("localDay", .text)
                table.column("payload", .blob).notNull()
                table.column("calculationVersion", .integer).notNull()
            }

            try db.create(table: "calibrationDecisions") { table in
                table.primaryKey("id", .text)
                table.column("decidedAt", .datetime).notNull()
                table.column("payload", .blob).notNull()
                table.column("calculationVersion", .integer).notNull()
            }

            try db.create(table: "pendingAnalyses") { table in
                table.primaryKey("requestId", .text)
                table.column("mealId", .text).notNull().unique().references("meals", onDelete: .cascade)
                table.column("attemptCount", .integer).notNull().defaults(to: 0)
                table.column("nextAttemptAt", .datetime)
                table.column("lastErrorCode", .text)
            }
        }
        migrator.registerMigration("v2-health-source-device") { db in
            try db.alter(table: "healthObservations") { table in
                table.add(column: "sourceDevice", .text).notNull().defaults(to: "")
            }
        }
        return migrator
    }
}
