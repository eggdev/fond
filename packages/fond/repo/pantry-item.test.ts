import { expect, test } from 'bun:test';

import type {
  DailyCheckin,
  HouseholdProfile,
  MealVote,
  PantryItem,
} from '@repo/fond/contract/fond';
import * as CheckinRepo from '@repo/fond/repo/daily-checkin';
import * as ProfileRepo from '@repo/fond/repo/household-profile';
import * as MealVoteRepo from '@repo/fond/repo/meal-vote';
import * as PantryItemRepo from '@repo/fond/repo/pantry-item';
import * as TestingFond from '@repo/fond/testing/fond';
import { Database } from '@repo/sync/service/database';
import { Effect } from 'effect';

const pantryRecord: PantryItem = {
  id: 'pantry-item-1',
  spaceId: 'general',
  itemId: 'chicken-breast',
  displayName: 'chicken breasts, boneless skinless, raw',
  rawInput: '2 lb chicken breast',
  storage: 'freezer',
  amount: 2,
  unit: 'lb',
  level: 'full',
  matchStatus: 'verified',
  suggestedItemId: null,
  suggestedName: null,
  confidence: 1,
  addedBy: 'brendan',
  useBy: '2026-12-28',
  createdAt: '2026-12-14T12:00:00.000Z',
  updatedAt: '2026-12-14T12:30:00.000Z',
};

const profileRecord: HouseholdProfile = {
  id: 'brendan',
  spaceId: 'general',
  name: 'Brendan',
  role: 'owner',
  initials: 'B',
  colorSlot: 0,
  phase: 'cut',
  kcalTarget: 2250,
  proteinTarget: 175,
  carbsTarget: 215,
  fatTarget: 70,
  trainingKcalTarget: 2400,
  restKcalTarget: 2100,
  stepsDaily: 8000,
  programId: 'shred-upper-lower-4day',
  avoidList: ['pork'],
  setupComplete: true,
  createdAt: '2026-12-14T12:00:00.000Z',
  updatedAt: '2026-12-14T12:00:00.000Z',
};

const checkinRecord: DailyCheckin = {
  id: 'brendan:2026-12-14',
  spaceId: 'general',
  profileId: 'brendan',
  date: '2026-12-14',
  weightLb: 184.2,
  steps: 9400,
  proteinHit: true,
  kcalHit: true,
  creatine: true,
  sleepHours: 7.5,
  workoutDone: true,
  zone2Done: false,
  updatedAt: '2026-12-14T22:00:00.000Z',
};

const voteRecord: MealVote = {
  id: '2026-12-14:brendan:buffalo-chicken-rice-bowls',
  spaceId: 'general',
  weekOf: '2026-12-14',
  profileId: 'brendan',
  recipeId: 'buffalo-chicken-rice-bowls',
  vote: 'craving',
  updatedAt: '2026-12-14T20:00:00.000Z',
};

test('a pantry item record becomes a row and comes back the same', () => {
  expect(PantryItemRepo.toRecord(PantryItemRepo.toRow(pantryRecord, 'org-a'))).toEqual(
    pantryRecord,
  );
});

test('all four fond repos round-trip through SQLite with organization isolation', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      yield* PantryItemRepo.insertPantryItem(db, PantryItemRepo.toRow(pantryRecord, 'org-a'));
      yield* ProfileRepo.upsertHouseholdProfile(db, ProfileRepo.toRow(profileRecord, 'org-a'));
      yield* CheckinRepo.upsertDailyCheckin(db, CheckinRepo.toRow(checkinRecord, 'org-a'));
      yield* MealVoteRepo.upsertMealVote(db, MealVoteRepo.toRow(voteRecord, 'org-a'));

      const pantryMine = yield* PantryItemRepo.findPantryItem(db, 'org-a', pantryRecord.id);
      const pantryOther = yield* PantryItemRepo.findPantryItem(db, 'org-b', pantryRecord.id);
      const profileMine = yield* ProfileRepo.findHouseholdProfile(db, 'org-a', profileRecord.id);
      const checkinMine = yield* CheckinRepo.findDailyCheckin(db, 'org-a', checkinRecord.id);
      const voteMine = yield* MealVoteRepo.findMealVote(db, 'org-a', voteRecord.id);

      return { pantryMine, pantryOther, profileMine, checkinMine, voteMine };
    }).pipe(Effect.provide(TestingFond.FondDatabaseTest())),
  );

  expect(result.pantryMine && PantryItemRepo.toRecord(result.pantryMine)).toEqual(pantryRecord);
  expect(result.pantryOther).toBeUndefined();
  expect(result.profileMine && ProfileRepo.toRecord(result.profileMine)).toEqual(profileRecord);
  expect(result.checkinMine && CheckinRepo.toRecord(result.checkinMine)).toEqual(checkinRecord);
  expect(result.voteMine && MealVoteRepo.toRecord(result.voteMine)).toEqual(voteRecord);
});
