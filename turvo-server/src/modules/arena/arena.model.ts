import { db } from "../../config/db.ts"

export interface Arena {
    _id: string
    ownerId: string
    name: string
    description?: string
    location: string       
    timeZone: string               
    status: "draft" | "published" | "unpublished" | "suspended"
    version: 1
    createdAt: string
    updatedAt: string
}


export const arenaCollection = db.collection<Arena>('arenas');