import type { Request, Response } from 'express';
import arenaService from './arena.service.ts';
const getAllArenas = async (req: Request, res: Response) => {
    const arenas = await arenaService.loadArenas();
    res.send({data: arenas})
}


export default { 
    getAllArenas
}