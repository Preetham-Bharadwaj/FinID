import { Router } from 'express';
import { presentAccount } from '../services/accounts.js';

export function createLenderRoutes({ lender, consents, schemas, limits }) {
  const router = Router();
  const me = (req) => req.user.account.id;

  router.get('/recent', async (req, res) => res.json({ profiles: await lender.listRecent(me(req)) }));

  router.post('/search', limits.lookup, async (req, res) => {
    res.json(await lender.search(me(req), schemas.finId.parse(req.body).finId));
  });

  router.get('/requests', async (req, res) => {
    const { status } = schemas.requestsQuery.parse(req.query);
    res.json({ requests: await lender.listRequests(me(req), status) });
  });
  router.post('/requests', limits.accessRequest, async (req, res) => {
    const { finId, scopes } = schemas.requestAccess.parse(req.body);
    await consents.requestAccess(presentAccount(req.user.account), finId, scopes);
    res.status(202).json({
      finId,
      access: 'pending',
      message: 'If this FinID is active, the worker will be asked to share their profile.',
    });
  });

  router.get('/profiles/:finId', limits.lookup, async (req, res) => {
    res.json(await lender.getProfile(me(req), schemas.finId.parse(req.params).finId));
  });

  router.get('/evaluations', async (req, res) => {
    res.json(await lender.listEvaluations(me(req), schemas.evaluationsQuery.parse(req.query)));
  });
  router.post('/evaluations', limits.lookup, async (req, res) => {
    res.status(201).json(await lender.saveEvaluation(me(req), schemas.finId.parse(req.body).finId));
  });

  return router;
}
