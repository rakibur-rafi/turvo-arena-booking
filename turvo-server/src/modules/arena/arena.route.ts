import {Router} from 'express';
import arenaController from './arena.controller.ts';

export const arenaRouter = Router();

arenaRouter.get('/', arenaController.getAllArenas);