import {
  findMissingRosterTrainers,
  RosterPerson,
  rosterPersonFromRow,
} from './roster-warnings';

const diego: RosterPerson = { personNumber: '2267372', name: 'Diego Yildirim' };
const event = (overrides: Record<string, string> = {}) => ({
  user_name: 'Diego Yildirim',
  user_participation: 'STATUS_CONFIRMED',
  event_id: '1',
  event_name: 'Training',
  event_type: 'training',
  event_date_start: '11-12-2026',
  ...overrides,
});

describe('missing NDS roster trainers', () => {
  it('reads German CSV and XLSX roster headers consistently', () => {
    expect(
      rosterPersonFromRow({
        PERSONENNUMMER: '2267372',
        NAME: 'Yildirim',
        VORNAME: 'Diego',
      }),
    ).toEqual(diego);
    expect(
      rosterPersonFromRow({
        Personennummer: '2267372',
        Name: 'Yildirim',
        Vorname: 'Diego',
      }),
    ).toEqual(diego);
  });

  it('does not assign ambiguous names to a trainer', () => {
    expect(
      findMissingRosterTrainers(
        'E',
        [{ team: 'Ea', persons: [] }],
        [diego, { ...diego, personNumber: 'other' }],
        [event()],
      ),
    ).toEqual([]);
  });

  it('groups and deduplicates confirmed activities for trainers absent from both subteams', () => {
    const result = findMissingRosterTrainers(
      'E',
      [
        { team: 'Ea', persons: [] },
        { team: 'Eb', persons: [] },
      ],
      [diego],
      [
        event(),
        event(),
        event({ event_id: '2', event_date_start: '03-09-2026' }),
        event({ event_id: '3', user_participation: 'STATUS_REJECTED' }),
        event({ event_id: '4', user_participation: 'STATUS_NOT_CHOOSED' }),
        event({ user_name: 'Unknown Player' }),
      ],
    );
    expect(result).toEqual([
      expect.objectContaining({
        sourceTeam: 'E',
        rosterTeams: ['Ea', 'Eb'],
        personNumber: '2267372',
        trainerName: 'Diego Yildirim',
        activities: [
          expect.objectContaining({ date: '03.09.2026' }),
          expect.objectContaining({ date: '11.12.2026' }),
        ],
      }),
    ]);
  });

  it('does not warn when a trainer is registered in a sibling or as a participant', () => {
    expect(
      findMissingRosterTrainers(
        'E',
        [
          { team: 'Ea', persons: [] },
          { team: 'Eb', persons: [diego] },
        ],
        [diego],
        [event()],
      ),
    ).toEqual([]);
  });

  it('recognizes aliases, umlauts and shortened first names without matching just a surname', () => {
    const trainers = [
      { personNumber: '1', name: 'Abdülkadir Civrilli' },
      { personNumber: '2', name: 'Silvio Fabio Müller' },
      { personNumber: '3', name: 'Ermanno Jan Ciccarese' },
    ];
    const rows = [
      'Kadir Civrilli',
      'Fabio Müller',
      'Ermanno Ciccarese',
      'Other Ciccarese',
    ].map((user_name) => event({ user_name }));
    expect(
      findMissingRosterTrainers(
        'E',
        [{ team: 'Ea', persons: [] }],
        trainers,
        rows,
      )
        .map((r) => r.personNumber)
        .sort(),
    ).toEqual(['1', '2', '3']);
  });

  it('ignores empty names and nonconfirmed attendance', () => {
    expect(
      findMissingRosterTrainers(
        'B',
        [{ team: 'B', persons: [] }],
        [diego],
        [
          event({ user_name: '' }),
          event({ user_participation: 'STATUS_NOT_NOMINATED' }),
        ],
      ),
    ).toEqual([]);
  });
});
