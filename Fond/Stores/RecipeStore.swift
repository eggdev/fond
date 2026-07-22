import Foundation
import GRDB

enum RecipeStoreError: Error, Equatable, Sendable {
    case emptyName
    case emptyItemName
    case emptyUnit
    case invalidAmount
    case invalidNutrition
}

struct RecipeStore: Sendable {
    let database: AppDatabase

    func save(_ recipe: Recipe) throws {
        try validate(recipe)
        try database.writer.write { db in
            try RecipeRecord(recipe: recipe).save(db)
            try RecipeItemRecord
                .filter(Column("recipeId") == recipe.id.uuidString)
                .deleteAll(db)
            for (position, item) in recipe.items.enumerated() {
                try RecipeItemRecord(item: item, recipeID: recipe.id, position: position).insert(db)
            }
        }
    }

    func fetch(id: UUID) throws -> Recipe? {
        try database.writer.read { db in
            guard let record = try RecipeRecord.fetchOne(db, key: id.uuidString) else {
                return nil
            }
            return try domainRecipe(record, in: db)
        }
    }

    func fetchAll() throws -> [Recipe] {
        try database.writer.read { db in
            try RecipeRecord
                .order(Column("updatedAt").desc, Column("name"), Column("id"))
                .fetchAll(db)
                .map { try domainRecipe($0, in: db) }
        }
    }

    func delete(id: UUID) throws {
        _ = try database.writer.write { db in
            try RecipeRecord.deleteOne(db, key: id.uuidString)
        }
    }

    private func domainRecipe(_ record: RecipeRecord, in db: Database) throws -> Recipe {
        let items = try RecipeItemRecord
            .filter(Column("recipeId") == record.id)
            .order(Column("position"))
            .fetchAll(db)
            .map(\.domainItem)
        return Recipe(
            id: UUID(uuidString: record.id)!,
            name: record.name,
            createdAt: record.createdAt,
            updatedAt: record.updatedAt,
            items: items
        )
    }

    private func validate(_ recipe: Recipe) throws {
        guard !recipe.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw RecipeStoreError.emptyName
        }
        for item in recipe.items {
            guard !item.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                throw RecipeStoreError.emptyItemName
            }
            guard !item.unit.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                throw RecipeStoreError.emptyUnit
            }
            guard item.amount.isFinite, item.amount >= 0 else {
                throw RecipeStoreError.invalidAmount
            }
            let nutrients = [item.calories, item.proteinGrams, item.carbohydrateGrams, item.fatGrams]
                .compactMap { $0 }
            guard nutrients.allSatisfy({ $0.isFinite && $0 >= 0 }) else {
                throw RecipeStoreError.invalidNutrition
            }
        }
    }
}

private struct RecipeRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "recipes"

    let id: String
    let name: String
    let createdAt: Date
    let updatedAt: Date

    init(recipe: Recipe) {
        id = recipe.id.uuidString
        name = recipe.name.trimmingCharacters(in: .whitespacesAndNewlines)
        createdAt = recipe.createdAt
        updatedAt = recipe.updatedAt
    }
}

private struct RecipeItemRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "recipeItems"

    let id: String
    let recipeId: String
    let position: Int
    let name: String
    let amount: Double
    let unit: String
    let calories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?

    init(item: RecipeItem, recipeID: UUID, position: Int) {
        id = item.id.uuidString
        recipeId = recipeID.uuidString
        self.position = position
        name = item.name.trimmingCharacters(in: .whitespacesAndNewlines)
        amount = item.amount
        unit = item.unit.trimmingCharacters(in: .whitespacesAndNewlines)
        calories = item.calories
        proteinGrams = item.proteinGrams
        carbohydrateGrams = item.carbohydrateGrams
        fatGrams = item.fatGrams
    }

    var domainItem: RecipeItem {
        RecipeItem(
            id: UUID(uuidString: id)!,
            name: name,
            amount: amount,
            unit: unit,
            calories: calories,
            proteinGrams: proteinGrams,
            carbohydrateGrams: carbohydrateGrams,
            fatGrams: fatGrams
        )
    }
}
