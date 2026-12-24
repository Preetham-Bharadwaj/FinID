import { Router } from 'express';

export function createWorkerRoutes({ worker, consents, schemas }) {
  const router = Router();
  const me = (req) => req.user.account.id;
  const idFrom = (req) => schemas.id.parse(req.params).id;

  router.get('/dashboard', async (req, res) => res.json(await worker.getDashboard(me(req))));

  router.get('/profile', async (req, res) => res.json(await worker.getProfile(me(req))));
  router.patch('/profile', async (req, res) => {
    res.json(await worker.updateProfile(me(req), schemas.updateProfile.parse(req.body)));
  });

  router.get('/income', async (req, res) => {
    const { months } = schemas.incomeQuery.parse(req.query);
    res.json(await worker.getIncome(me(req), months));
  });
  router.post('/income', async (req, res) => {
    res.status(201).json(await worker.addIncome(me(req), schemas.addIncome.parse(req.body)));
  });
  router.delete('/income/:id', async (req, res) => {
    await worker.deleteIncome(me(req), idFrom(req));
    res.status(204).end();
  });
  router.post('/work-days', async (req, res) => {
    res.status(201).json(await worker.addWorkDay(me(req), schemas.addWorkDay.parse(req.body)));
  });

  router.get('/insights', async (req, res) => res.json(await worker.getInsights(me(req))));

  router.get('/alerts', async (req, res) => {
    res.json(await worker.getAlerts(me(req), schemas.alertsQuery.parse(req.query).unread));
  });
  router.post('/alerts/read-all', async (req, res) => {
    await worker.markAllAlertsRead(me(req));
    res.status(204).end();
  });
  router.post('/alerts/:id/read', async (req, res) => {
    res.json(await worker.markAlertRead(me(req), idFrom(req)));
  });

  router.get('/access', async (req, res) => {
    res.json({ requests: await consents.listForWorker(me(req)) });
  });
  router.post('/access/:id/allow', async (req, res) => {
    await consents.grant(me(req), idFrom(req), schemas.grant.parse(req.body).scopes);
    res.status(204).end();
  });
  router.post('/access/:id/decline', async (req, res) => {
    await consents.decline(me(req), idFrom(req));
    res.status(204).end();
  });
  router.post('/access/:id/stop', async (req, res) => {
    await consents.revoke(me(req), idFrom(req));
    res.status(204).end();
  });

  return router;
}
