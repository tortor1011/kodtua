import { Router } from "express";
import type { ConcertRepositoryPort } from "./concert.repository.js";
export declare function createConcertRouter(repository?: ConcertRepositoryPort): Router;
