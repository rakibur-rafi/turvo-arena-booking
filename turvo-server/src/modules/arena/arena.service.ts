import { arenaCollection, type Arena } from "./arena.model.ts";

const loadArenas= async (): Promise<Arena[]> => {
    const arenas= arenaCollection.find().toArray(); 
    return arenas
}

export default {
    loadArenas
}

