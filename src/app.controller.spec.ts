import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  it('returns roster warnings with the requested season and team', async () => {
    const service = new AppService();
    const warnings = [
      {
        sourceTeam: 'E',
        rosterTeams: ['Ea', 'Eb'],
        personNumber: '2267372',
        trainerName: 'Diego Yildirim',
        activities: [
          {
            eventId: '1',
            date: '11.12.2026',
            type: 'training',
            name: 'Training',
          },
        ],
      },
    ];
    const audit = jest
      .spyOn(service, 'listRosterWarnings')
      .mockResolvedValue(warnings);
    const controller = new AppController(service);
    await expect(controller.getRosterWarnings('2026-2', 'E')).resolves.toEqual(
      warnings,
    );
    expect(audit).toHaveBeenCalledWith('2026-2', 'E');
  });

  describe('root', () => {
    it('should return app config', () => {
      expect(appController.getRoot()).toMatchObject({
        title: 'FCRWW - SpielerPlus to NDS.',
      });
    });
  });
});
