export interface RosterPerson {
  personNumber: string;
  name: string;
}

/** NDS CSV headers are uppercase; XLSX exports use title case. */
export function rosterPersonFromRow(row: Record<string, string>): RosterPerson {
  const values = Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]),
  );
  return {
    personNumber: (values.personennummer ?? '').trim(),
    name: [values.vorname, values.name].filter(Boolean).join(' ').trim(),
  };
}

export interface MissingRosterTrainer {
  sourceTeam: string;
  rosterTeams: string[];
  personNumber: string;
  trainerName: string;
  activities: Array<{
    eventId: string;
    date: string;
    type: string;
    name: string;
  }>;
}

function nameTokens(name: string): string[] {
  const aliases: Record<string, string> = {
    'Kadir Civrilli': 'Abdülkadir Civrilli',
    'Ylli Lumani': 'Uli Lumani',
    'Fabio Müller': 'Silvio Fabio Müller',
  };
  return (aliases[name.trim()] ?? name)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function sameName(left: string, right: string): boolean {
  const a = nameTokens(left);
  const b = nameTokens(right);
  // Require at least a first and last name; never infer identity from one token.
  return (
    a.length >= 2 &&
    b.length >= 2 &&
    (a.every((token) => b.includes(token)) ||
      b.every((token) => a.includes(token)))
  );
}

export function findMissingRosterTrainers(
  sourceTeam: string,
  rosters: Array<{ team: string; persons: RosterPerson[] }>,
  knownTrainers: RosterPerson[],
  statistics: Record<string, string>[],
): MissingRosterTrainer[] {
  const warnings = new Map<string, MissingRosterTrainer>();
  const registered = rosters.flatMap((roster) => roster.persons);
  for (const row of statistics) {
    if (row.user_participation !== 'STATUS_CONFIRMED') continue;
    const candidates = knownTrainers.filter((trainer) =>
      sameName(trainer.name, row.user_name ?? ''),
    );
    const ids = new Set(candidates.map((trainer) => trainer.personNumber));
    // Ambiguous names need manual review, not a warning assigned to the wrong trainer.
    if (ids.size !== 1) continue;
    const trainer = candidates[0];
    if (
      registered.some(
        (person) =>
          person.personNumber === trainer.personNumber ||
          sameName(person.name, row.user_name ?? ''),
      )
    )
      continue;
    let warning = warnings.get(trainer.personNumber);
    if (!warning) {
      warning = {
        sourceTeam,
        rosterTeams: rosters.map((roster) => roster.team),
        personNumber: trainer.personNumber,
        trainerName: trainer.name,
        activities: [],
      };
      warnings.set(trainer.personNumber, warning);
    }
    const activity = {
      eventId: row.event_id ?? '',
      date: (row.event_date_start ?? '').replace(/-/g, '.'),
      type: row.event_type ?? '',
      name: row.event_name ?? '',
    };
    if (
      !warning.activities.some(
        (existing) => JSON.stringify(existing) === JSON.stringify(activity),
      )
    )
      warning.activities.push(activity);
  }
  for (const warning of warnings.values()) {
    warning.activities.sort(
      (a, b) =>
        a.date
          .split('.')
          .reverse()
          .join('')
          .localeCompare(b.date.split('.').reverse().join('')) ||
        a.eventId.localeCompare(b.eventId),
    );
  }
  return [...warnings.values()].sort((a, b) =>
    a.trainerName.localeCompare(b.trainerName),
  );
}
