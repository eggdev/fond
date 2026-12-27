import type { QueuedWorkout } from '@repo/workout/contract/workout';
import * as AthCrypto from '@repo/workout/types/ath-crypto';
import * as Blocks from '@repo/workout/types/ath-package-blocks';
import type {
  AthCurrentRecord,
  AthExportInput,
  AthExportManifest,
  AthPackageDocument,
  AthRecordRevision,
  AthRecordType,
  BuiltAthPackage,
} from '@repo/workout/types/ath-package-blocks';
import * as Vitals from '@repo/workout/types/ath-package-vitals';
import type { HeartRateProfile } from '@repo/workout/types/heart-rate';

function resolveMaxHrBasis(source: HeartRateProfile['maxHrSource']): {
  readonly basis: 'set' | 'recorded' | 'model';
  readonly method: string;
} {
  if (source === 'manual') {
    return { basis: 'set', method: 'athlete_configured' };
  }
  if (source === 'observed') {
    return { basis: 'recorded', method: 'peak_recorded_heart_rate' };
  }
  return { basis: 'model', method: 'age_formula_208_minus_0_7_age' };
}

function resolveCompletionStatus(
  status: QueuedWorkout['status'],
): 'completed' | 'skipped' | 'planned' {
  if (status === 'completed') {
    return 'completed';
  }
  if (status === 'skipped') {
    return 'skipped';
  }
  return 'planned';
}

export function buildAthPackage(input: AthExportInput): BuiltAthPackage {
  const anchorMs = Math.max(1_700_000_000_000, Math.trunc(input.exportedAtMs));
  const exportedAt = AthCrypto.isoUtcMillis(anchorMs);
  const effectiveDate = /^\d{4}-\d{2}-\d{2}$/u.test(input.todayDate)
    ? input.todayDate
    : exportedAt.slice(0, 10);
  const exportYear = Number(effectiveDate.slice(0, 4)) || 2026;
  const databaseId = AthCrypto.uuidV7FromSeed(1_700_000_000_000, `fond:ath-db:${input.userId}`);

  const records: AthCurrentRecord[] = [];
  const revisions: AthRecordRevision[] = [];

  const appendRecord: Vitals.AppendAthRecordFn = (
    createdMs,
    seedKey,
    recordType,
    data,
    author,
    extensions,
  ) => {
    const recordId = AthCrypto.uuidV7FromSeed(createdMs, `${input.userId}:${seedKey}`);
    const createdAt = AthCrypto.isoUtcMillis(createdMs);
    const changedBy: AthRecordRevision['changed_by'] =
      author === 'athlete'
        ? { author_type: 'athlete' }
        : {
            author_type: 'tool',
            tool: 'fond',
            tool_version: Blocks.FOND_TOOL_VERSION,
          };
    records.push({
      record_id: recordId,
      created_at: createdAt,
      current_revision: 1,
      is_deleted: false,
      record_type: recordType,
      data,
      ...(extensions === undefined ? {} : { extensions }),
    });
    revisions.push({
      record_id: recordId,
      revision: 1,
      previous_revision: null,
      became_known_at: createdAt,
      became_known_at_basis: 'local_write',
      changed_by: changedBy,
      record_type: recordType,
      data,
      ...(extensions === undefined ? {} : { extensions }),
    });
    return recordId;
  };

  appendRecord(
    1_700_000_001_000,
    'profile',
    'athlete_profile',
    {
      birth_year: Math.max(1900, Math.min(2100, exportYear - input.hrProfile.ageYears)),
      display_units: input.weightUnit === 'kg' ? 'metric' : 'imperial',
    },
    'tool',
  );

  const fondPlayerSourceId = appendRecord(
    1_700_000_002_000,
    'source:fond-player',
    'source',
    {
      source_type: 'connector',
      data_writer: 'fond',
      data_route: 'fond_workout_player',
      vendor: 'fond',
      detail: 'Fond guided workout studio',
    },
    'tool',
  );

  const healthKitSourceId =
    input.healthDays.length > 0
      ? appendRecord(
          1_700_000_003_000,
          'source:apple-healthkit',
          'source',
          {
            source_type: 'connector',
            data_writer: 'fond',
            data_route: 'apple_healthkit',
            vendor: 'apple',
            detail: 'Apple HealthKit vitals synced through Fond',
          },
          'tool',
        )
      : fondPlayerSourceId;

  const { basis: maxHrBasis, method: maxHrMethod } = resolveMaxHrBasis(input.hrProfile.maxHrSource);
  appendRecord(
    anchorMs - 1000,
    `intensity:max-hr:${input.hrProfile.maxHrBpm}:${input.hrProfile.maxHrSource}`,
    'intensity_reference',
    {
      authorship: {
        author: {
          author_type: 'tool',
          tool: 'fond',
          tool_version: Blocks.FOND_TOOL_VERSION,
          calculation_version: 'fond-karvonen-v2',
        },
        authored_at: exportedAt,
        evidence: [],
        content_version: 1,
        status: 'active',
      },
      quantity: 'maximum_heart_rate',
      value: input.hrProfile.maxHrBpm,
      unit: 'bpm',
      effective_date: effectiveDate,
      basis: maxHrBasis,
      method: maxHrMethod,
    },
    'tool',
  );

  const sessionRecordIdByDateAndTitle = new Map<string, string>();
  for (const session of input.sessions) {
    const endMs = Blocks.parseTimestampMs(session.completedAt, anchorMs);
    const durationMinutes = Math.max(1, session.durationMinutes);
    const durationSeconds = durationMinutes * 60;
    const startIso = AthCrypto.isoUtcMillis(Math.max(0, endMs - durationSeconds * 1000));
    const endIso = AthCrypto.isoUtcMillis(endMs);
    const sportMeta = Blocks.sportAndMachineForArchetype(session.archetype);
    const activeKcal = Blocks.estimateSessionActiveKcal(session.archetype, durationMinutes);

    const recordId = appendRecord(
      endMs,
      `workout-session:${session.id}`,
      'workout_session',
      {
        source_id: fondPlayerSourceId,
        provider_record_id: session.id,
        received_at: endIso,
        received_at_basis: 'local_write_time',
        start_at: startIso,
        end_at: endIso,
        input_start_timestamp: Blocks.makeTimestampReceipt(startIso),
        input_end_timestamp: Blocks.makeTimestampReceipt(endIso),
        name: session.title,
        activity_type: sportMeta.activityType,
        sport: sportMeta.sport,
        machine: sportMeta.machine,
        source_reported_summaries: [
          {
            summary_type: 'duration',
            standard_value: durationSeconds,
            standard_unit: 's',
            input_value: durationSeconds,
            input_unit: 's',
          },
          {
            summary_type: 'active_energy',
            standard_value: activeKcal,
            standard_unit: 'kcal',
            input_value: activeKcal,
            input_unit: 'kcal',
          },
        ],
      },
      'tool',
      {
        'app.fond/session': {
          fond_session_id: session.id,
          archetype: session.archetype,
          shortened: session.shortened,
          date: session.date,
        },
      },
    );
    sessionRecordIdByDateAndTitle.set(`${session.date}::${session.title}`, recordId);
  }

  for (const workout of input.queuedWorkouts) {
    const planMs = Blocks.parseTimestampMs(
      workout.updatedAt,
      Blocks.parseTimestampMs(workout.date, anchorMs),
    );
    const planIso = AthCrypto.isoUtcMillis(planMs);
    const sportMeta = Blocks.sportAndMachineForArchetype(workout.archetype);
    const decodedPlan = Blocks.decodeSessionPlanFromEnvelope(workout.planJson);
    const athBlocks =
      decodedPlan && decodedPlan.blocks.length > 0
        ? decodedPlan.blocks.map(Blocks.mapFondBlockToAthBlock)
        : [
            {
              block_type: workout.archetype,
              block_role: 'work',
              title: workout.title,
              planned_duration_s: Math.max(60, workout.durationMinutes * 60),
            },
          ];

    const matchedSessionId =
      workout.status === 'completed'
        ? sessionRecordIdByDateAndTitle.get(`${workout.date}::${workout.title}`)
        : undefined;

    appendRecord(
      planMs,
      `planned-session:${workout.id}`,
      'planned_session',
      {
        authorship: {
          author: {
            author_type: 'tool',
            tool: 'fond',
            tool_version: Blocks.FOND_TOOL_VERSION,
            calculation_version: 'fond-planner-v2',
          },
          authored_at: planIso,
          evidence: [],
          content_version: 1,
          status: workout.status === 'completed' ? 'completed' : 'active',
        },
        title: workout.title,
        scheduled_date: workout.date,
        activity_type: sportMeta.activityType,
        sport: sportMeta.sport,
        machine: sportMeta.machine,
        completion_status: resolveCompletionStatus(workout.status),
        ...(matchedSessionId === undefined
          ? {}
          : { completed_workout_session_id: matchedSessionId }),
        blocks: athBlocks,
      },
      'tool',
      {
        'app.fond/queued-workout': {
          fond_queued_id: workout.id,
          archetype: workout.archetype,
          shortened: workout.shortened,
          duration_minutes: Math.max(1, workout.durationMinutes),
        },
      },
    );

    const notes = Blocks.extractConstraintNotes(workout.constraintsJson);
    for (let idx = 0; idx < notes.length; idx++) {
      const note = notes[idx];
      if (!note) {
        continue;
      }
      appendRecord(
        planMs + idx + 1,
        `athlete-report:${workout.id}:${idx}:${note}`,
        'athlete_report',
        {
          report_type: Blocks.classifyReportType(note),
          reported_at: planIso,
          input_reported_at: Blocks.makeTimestampReceipt(planIso),
          reported_via: 'text',
          note,
        },
        'athlete',
      );
    }
  }

  for (const day of input.healthDays) {
    Vitals.appendVitalDayRecords(day, anchorMs, healthKitSourceId, appendRecord);
  }

  const databaseRevision = records.length;
  const athleteJson: AthPackageDocument = {
    athleticstandard_version: Blocks.ATH_FORMAT_VERSION,
    database_id: databaseId,
    database_revision: databaseRevision,
    records,
    record_revisions: revisions,
    record_deletions: [],
    record_erasure_markers: [],
    record_import_keys: [],
    measurement_series_files: [],
  };

  const athleteJsonText = `${JSON.stringify(athleteJson, null, 2)}\n`;
  const athleteBytes = AthCrypto.utf8Bytes(athleteJsonText);
  const athleteSha256 = AthCrypto.sha256Hex(athleteBytes);

  const countByType = new Map<AthRecordType, number>();
  for (const rec of records) {
    countByType.set(rec.record_type, (countByType.get(rec.record_type) ?? 0) + 1);
  }

  const manifestJson: AthExportManifest = {
    athleticstandard_version: Blocks.ATH_FORMAT_VERSION,
    source_database_id: databaseId,
    database_revision: databaseRevision,
    exported_at: exportedAt,
    files: [{ file: 'athlete.ath.json', sha256: athleteSha256, byte_count: athleteBytes.length }],
    record_counts: Blocks.ATH_RECORD_TYPES.map((recordType) => {
      const count = countByType.get(recordType) ?? 0;
      return {
        record_type: recordType,
        current_record_count: count,
        revision_count: count,
        deletion_count: 0,
        import_key_count: 0,
      };
    }),
    erasure_marker_count: 0,
  };

  const manifestJsonText = `${JSON.stringify(manifestJson, null, 2)}\n`;
  const zipFileName = `fond-ath-package-${effectiveDate}.zip`;
  const zipBytes = AthCrypto.buildStoredZip(
    [
      { name: 'athlete.ath.json', bytes: athleteBytes },
      { name: 'export-manifest.json', bytes: AthCrypto.utf8Bytes(manifestJsonText) },
    ],
    anchorMs,
  );
  const bundleJsonText = `${JSON.stringify(
    { 'export-manifest.json': manifestJson, 'athlete.ath.json': athleteJson },
    null,
    2,
  )}\n`;

  return {
    databaseId,
    databaseRevision,
    exportedAt,
    recordCount: records.length,
    athleteJson,
    athleteJsonText,
    manifestJson,
    manifestJsonText,
    bundleJsonText,
    zipFileName,
    zipBytes,
  };
}
