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
        migrator.registerMigration("v4-private-analysis-cutover") { db in
            let legacyMealIDs = try String.fetchAll(
                db,
                sql: """
                SELECT meals.id
                FROM meals
                JOIN pendingAnalyses ON pendingAnalyses.mealId = meals.id
                WHERE meals.state = ?
                  AND pendingAnalyses.status = ?
                  AND COALESCE(meals.analysisSchemaVersion, 0) != 2
                """,
                arguments: [
                    MealState.awaitingConfirmation.rawValue,
                    PendingAnalysisStatus.completed.rawValue,
                ]
            )
            guard !legacyMealIDs.isEmpty else { return }
            let placeholders = legacyMealIDs.map { _ in "?" }.joined(separator: ", ")

            try db.execute(
                sql: """
                DELETE FROM mealItems
                WHERE mealId IN (
                    SELECT meals.id
                    FROM meals
                    JOIN pendingAnalyses ON pendingAnalyses.mealId = meals.id
                    WHERE meals.state = ?
                      AND pendingAnalyses.status = ?
                      AND COALESCE(meals.analysisSchemaVersion, 0) != 2
                )
                """,
                arguments: [
                    MealState.awaitingConfirmation.rawValue,
                    PendingAnalysisStatus.completed.rawValue,
                ]
            )
            try db.execute(
                sql: """
                UPDATE pendingAnalyses
                SET status = ?, attemptCount = 0, nextAttemptAt = NULL,
                    lastErrorCode = NULL, updatedAt = CURRENT_TIMESTAMP,
                    resultPayload = NULL, responseFingerprint = NULL
                WHERE mealId IN (\(placeholders))
                """,
                arguments: StatementArguments(
                    [PendingAnalysisStatus.pending.rawValue] + legacyMealIDs
                )
            )
            try db.execute(
                sql: """
                UPDATE meals
                SET state = ?, rangeLower = NULL, rangeUpper = NULL,
                    analysisSchemaVersion = NULL
                WHERE id IN (\(placeholders))
                """,
                arguments: StatementArguments(
                    [MealState.pendingAnalysis.rawValue] + legacyMealIDs
                )
            )
        }
        migrator.registerMigration("v5-text-analysis-input") { db in
            try db.rename(table: "pendingAnalyses", to: "pendingAnalyses_v4")
            try db.create(table: "pendingAnalyses") { table in
                table.primaryKey("requestId", .text)
                table.column("mealId", .text)
                    .notNull()
                    .unique()
                    .references("meals", onDelete: .cascade)
                table.column("imageRelativePath", .text)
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
                table.check(sql: """
                    imageRelativePath IS NOT NULL
                    OR
                    (
                        mode = 'meal'
                        AND hints IS NOT NULL
                        AND length(trim(hints)) > 0
                    )
                    """)
            }
            try db.execute(sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                    attemptCount, nextAttemptAt, lastErrorCode, status,
                    leaseToken, leaseExpiresAt, resultPayload, responseFingerprint
                )
                SELECT
                    requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                    attemptCount, nextAttemptAt, lastErrorCode, status,
                    leaseToken, leaseExpiresAt, resultPayload, responseFingerprint
                FROM pendingAnalyses_v4
                """)
            try db.drop(table: "pendingAnalyses_v4")
        }
        migrator.registerMigration("v6-macro-provenance-barcode") { db in
            try db.alter(table: "mealItems") { table in
                table.add(column: "nutritionSourceKind", .text)
                table.add(column: "nutritionProvider", .text)
                table.add(column: "externalFoodID", .text)
                table.add(column: "nutritionRetrievedAt", .datetime)
                table.add(column: "nutrientBasis", .text)
                table.add(column: "servingMassGrams", .double)
            }
            try db.execute(
                sql: "UPDATE mealItems SET nutritionSourceKind = ?",
                arguments: [NutritionSourceKind.legacy.rawValue]
            )

            try db.alter(table: "recipeItems") { table in
                table.add(column: "nutritionSourceKind", .text)
                table.add(column: "nutritionProvider", .text)
                table.add(column: "externalFoodID", .text)
                table.add(column: "nutritionRetrievedAt", .datetime)
                table.add(column: "nutrientBasis", .text)
                table.add(column: "servingMassGrams", .double)
            }
            try db.execute(
                sql: "UPDATE recipeItems SET nutritionSourceKind = ?",
                arguments: [NutritionSourceKind.legacy.rawValue]
            )

            try db.alter(table: "healthObservations") { table in
                table.add(column: "evidenceKind", .text).notNull().defaults(to: "imported")
            }

            try db.rename(table: "pendingAnalyses", to: "pendingAnalyses_v5")
            try db.create(table: "pendingAnalyses") { table in
                table.primaryKey("requestId", .text)
                table.column("mealId", .text)
                    .notNull()
                    .unique()
                    .references("meals", onDelete: .cascade)
                table.column("imageRelativePath", .text)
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
                table.check(sql: """
                    imageRelativePath IS NOT NULL
                    OR
                    (
                        mode IN ('meal', 'barcode')
                        AND hints IS NOT NULL
                        AND length(trim(hints)) > 0
                    )
                    """)
            }
            try db.execute(sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                    attemptCount, nextAttemptAt, lastErrorCode, status,
                    leaseToken, leaseExpiresAt, resultPayload, responseFingerprint
                )
                SELECT
                    requestId, mealId, imageRelativePath, mode, hints, createdAt, updatedAt,
                    attemptCount, nextAttemptAt, lastErrorCode, status,
                    leaseToken, leaseExpiresAt, resultPayload, responseFingerprint
                FROM pendingAnalyses_v5
                """)
            try db.drop(table: "pendingAnalyses_v5")

            let staleMealIDs = try String.fetchAll(
                db,
                sql: """
                SELECT meals.id
                FROM meals
                JOIN pendingAnalyses ON pendingAnalyses.mealId = meals.id
                WHERE pendingAnalyses.status = ?
                  AND COALESCE(meals.analysisSchemaVersion, 0) != 3
                  AND meals.state = ?
                """,
                arguments: [
                    PendingAnalysisStatus.completed.rawValue,
                    MealState.awaitingConfirmation.rawValue,
                ]
            )
            guard !staleMealIDs.isEmpty else { return }
            let placeholders = staleMealIDs.map { _ in "?" }.joined(separator: ", ")
            try db.execute(
                sql: "DELETE FROM mealItems WHERE mealId IN (\(placeholders))",
                arguments: StatementArguments(staleMealIDs)
            )
            try db.execute(
                sql: """
                UPDATE pendingAnalyses
                SET status = ?, attemptCount = 0, nextAttemptAt = NULL,
                    lastErrorCode = NULL, updatedAt = CURRENT_TIMESTAMP,
                    resultPayload = NULL, responseFingerprint = NULL
                WHERE mealId IN (\(placeholders))
                """,
                arguments: StatementArguments(
                    [PendingAnalysisStatus.pending.rawValue] + staleMealIDs
                )
            )
            try db.execute(
                sql: """
                UPDATE meals
                SET state = ?, rangeLower = NULL, rangeUpper = NULL,
                    analysisSchemaVersion = NULL
                WHERE id IN (\(placeholders))
                """,
                arguments: StatementArguments(
                    [MealState.pendingAnalysis.rawValue] + staleMealIDs
                )
            )
        }
        migrator.registerMigration("v7-provider-provenance") { db in
            for tableName in ["mealItems", "recipeItems"] {
                try db.alter(table: tableName) { table in
                    table.add(column: "servingVolumeMilliliters", .double)
                    table.add(column: "nutritionAttribution", .text)
                    table.add(column: "nutritionLicense", .text)
                    table.add(column: "nutritionLicenseURL", .text)
                }
            }
        }
        migrator.registerMigration("v8-nutrition-corrections") { db in
            for tableName in ["mealItems", "recipeItems"] {
                try db.alter(table: tableName) { table in
                    table.add(column: "nutritionCorrectionFields", .text)
                        .notNull()
                        .defaults(to: "")
                }
            }
        }
        migrator.registerMigration("v9-health-observation-subtype") { db in
            // Nullable and additive: existing observations read back with no
            // subtype, which is what every metric except workouts wants anyway.
            try db.alter(table: "healthObservations") { table in
                table.add(column: "subtype", .text)
            }
        }
        migrator.registerMigration("v10-nutrient-basis") { db in
            // Nutrients for a single unit of each item, so a later quantity
            // change scales from the source instead of from the stored totals.
            // Nullable and additive: rows written before this keep a null
            // basis and fall back to proportional scaling.
            for tableName in ["mealItems", "recipeItems"] {
                try db.alter(table: tableName) { table in
                    table.add(column: "basisCalories", .double)
                    table.add(column: "basisProteinGrams", .double)
                    table.add(column: "basisCarbohydrateGrams", .double)
                    table.add(column: "basisFatGrams", .double)
                }
            }
        }
        migrator.registerMigration("v11-quick-log-confirmation-policy") { db in
            try db.alter(table: "pendingAnalyses") { table in
                table.add(column: "confirmationPolicy", .text)
                    .notNull()
                    .defaults(to: PendingAnalysisConfirmationPolicy.confirmationRequired.rawValue)
                    .check(sql: """
                        confirmationPolicy IN (
                            '\(PendingAnalysisConfirmationPolicy.confirmationRequired.rawValue)',
                            '\(PendingAnalysisConfirmationPolicy.autoConfirm.rawValue)'
                        )
                        """)
            }
            try db.create(
                index: "pendingAnalyses_schedulerRetry",
                on: "pendingAnalyses",
                columns: ["status", "nextAttemptAt", "createdAt", "requestId"]
            )
            try db.create(
                index: "pendingAnalyses_schedulerLease",
                on: "pendingAnalyses",
                columns: ["status", "leaseExpiresAt", "createdAt", "requestId"]
            )
            try db.create(
                index: "pendingAnalyses_quickLogLifecycle",
                on: "pendingAnalyses",
                columns: ["confirmationPolicy", "status", "createdAt", "requestId"]
            )
            try db.execute(sql: """
                CREATE INDEX pendingAnalyses_legacyRecovery
                ON pendingAnalyses (updatedAt DESC, requestId DESC)
                WHERE COALESCE(confirmationPolicy, '') != '\(PendingAnalysisConfirmationPolicy.autoConfirm.rawValue)'
                """)
        }
        return migrator
    }
}
