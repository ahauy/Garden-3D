import type pg from 'pg';

export interface HealthProbePort {
  checkDatabase(): Promise<boolean>;
}

const DEFAULT_HEALTH_TIMEOUT_MS = 3_000;

export function createPgHealthProbe(
  pool: pg.Pool,
  timeoutMs: number = DEFAULT_HEALTH_TIMEOUT_MS,
): HealthProbePort {
  return {
    async checkDatabase(): Promise<boolean> {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const probe = pool.query('SELECT 1 AS ok').then(
          () => true,
          () => false,
        );
        const timeout = new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), timeoutMs);
          timer.unref?.();
        });
        return await Promise.race([probe, timeout]);
      } catch {
        return false;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    },
  };
}
