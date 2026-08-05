import { Router } from 'express';
import { OrgController } from '../controllers/org.controller.js';
import { authenticateJwt } from '../middleware/auth.middleware.js';
import { requireOrgRole } from '../middleware/rbac.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { createOrgSchema, inviteMemberSchema } from '../validators/org.validator.js';
import { OrgRole } from '@prisma/client';

const router = Router();

router.use(authenticateJwt);

router.post('/', validateRequest(createOrgSchema), OrgController.createOrg);
router.get('/', OrgController.listUserOrgs);
router.get('/:orgId', OrgController.getOrgById);
router.post(
  '/:orgId/invite',
  requireOrgRole([OrgRole.OWNER, OrgRole.ADMIN]),
  validateRequest(inviteMemberSchema),
  OrgController.inviteMember
);

export default router;
