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
        migrator.registerMigration("v3-recipes-pending-analysis") { db in
            try db.create(table: "recipes") { table in
                table.primaryKey("id", .text)
                table.column("name", .text).notNull()
                table.column("createdAt", .datetime).notNull()
                table.column("updatedAt", .datetime).notNull().indexed()
            }

            try db.create(table: "recipeItems") { table in
                table.primaryKey("id", .text)
                table.column("recipeId", .text)
                    .notNull()
                    .indexed()
                    .references("recipes", onDelete: .cascade)
                table.column("position", .integer).notNull().check { $0 >= 0 }
                table.column("name", .text).notNull()
                table.column("amount", .double).notNull().check { $0 >= 0 }
                table.column("unit", .text).notNull()
                table.column("calories", .double).notNull().check { $0 >= 0 }
                table.column("proteinGrams", .double).check { $0 >= 0 }
                table.column("carbohydrateGrams", .double).check { $0 >= 0 }
                table.column("fatGrams", .double).check { $0 >= 0 }
                table.uniqueKey(["recipeId", "position"])
            }

            try db.rename(table: "pendingAnalyses", to: "pendingAnalyses_v1")
            try db.create(table: "pendingAnalyses") { table in
                table.primaryKey("requestId", .text)
                table.column("mealId", .text)
                    .notNull()
                    .unique()
                    .references("meals", onDelete: .cascade)
                table.column("imageRelativePath", .text).notNull()
                table.column("mode", .text)
                    .notNull()
                    .check(sql: "mode IN ('meal', 'nutritionLabel')")
                table.column("hints", .text)
                table.column("createdAt", .datetime).notNull()
                table.column("updatedAt", .datetime).notNull()
                table.column("attemptCount", .integer).notNull().defaults(to: 0).check { $0 >= 0 }
                table.column("nextAttemptAt", .datetime)
                table.column("lastErrorCode", .text)
                table.column("status", .text)
                    .notNull()
                    .defaults(to: "pending")
                    .check(sql: "status IN ('pending', 'processing', 'manualRetry', 'completed')")
                table.column("leaseToken", .text)
                table.column("leaseExpiresAt", .datetime)
                table.column("resultPayload", .blob)
                table.column("responseFingerprint", .text)
                table.check(sql: """
                    (status = 'processing' AND leaseToken IS NOT NULL AND leaseExpiresAt IS NOT NULL)
                    OR
                    (status != 'processing' AND leaseToken IS NULL AND leaseExpiresAt IS NULL)
                    """)
            }
            try db.execute(sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                    attemptCount, nextAttemptAt, lastErrorCode, status
                )
                SELECT
                    pending.requestId,
                    pending.mealId,
                    COALESCE(NULLIF(meals.imageRelativePath, ''), lower(pending.mealId) || '.jpg'),
                    CASE
                        WHEN meals.mode = 'nutritionLabel' THEN 'nutritionLabel'
                        ELSE 'meal'
                    END,
                    NULL,
                    CURRENT_TIMESTAMP,
                    CURRENT_TIMESTAMP,
                    pending.attemptCount,
                    pending.nextAttemptAt,
                    pending.lastErrorCode,
                    'pending'
                FROM pendingAnalyses_v1 AS pending
                JOIN meals ON meals.id = pending.mealId
                """)
            try db.drop(table: "pendingAnalyses_v1")
        }
        return migrator
    }
}
