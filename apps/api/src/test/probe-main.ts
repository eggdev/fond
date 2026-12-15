import { launch } from '@/main';
import * as Probe from '@/test/probe';

// The API's own composition root with the probe package added, so a spawned
// API offers the probe's tools when kickoff has replaced the product packages.
launch([Probe.probeServer]);
