import {Router} from 'express';
import { arenaRouter } from '../modules/arena/arena.route.ts';
import { availabilityRouter } from '../modules/availability/availability.route.ts';
import { paymentRouter } from '../modules/payment/payment.route.ts';

const router= Router()

router.use('/availability', availabilityRouter);
router.use('/arena', arenaRouter);
router.use('/payment', paymentRouter);

export default router;