import { useSQLiteContext } from 'expo-sqlite';
import type { Db } from '@/db/client';

export const useDb = () => useSQLiteContext() as unknown as Db;
