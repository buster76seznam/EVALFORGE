import { Command } from 'commander';
import fs from 'node:fs';

function baseUrl(opts: { url?: string }): string {
  return opts.url ?? process.env.EVALFORGE_API_BASE ?? 'http://localhost:3000';
}

async function api<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Network error: ${msg}`);
  }
  if (!res.ok) {
    let code = 'HTTP_ERROR';
    let message = res.statusText;
    try {
      const j = (await res.json()) as { error?: { code?: string; message?: string } };
      if (j.error?.code) code = j.error.code;
      if (j.error?.message) message = j.error.message;
    } catch {
      // ignore
    }
    const err = new Error(`${code}: ${message}`);
    (err as Error & { exitCode?: number }).exitCode = 1;
    throw err;
  }
  const ct = res.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) return (await res.json()) as T;
  return (await res.text()) as unknown as T;
}

function fail(err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(msg);
  const code = (err as { exitCode?: number })?.exitCode ?? 1;
  process.exit(code);
}

const program = new Command();
program.name('evalforge').description('EvalForge CLI').version('1.0.0');

const dataset = program.command('dataset').description('Dataset commands');

dataset
  .command('list')
  .option('--url <url>', 'API base URL')
  .action(async (opts: { url?: string }) => {
    try {
      const u = baseUrl(opts);
      const body = (await api('GET', `${u}/api/datasets`)) as {
        data: {
          datasets: Array<{
            id: string;
            name: string;
            category: string;
            createdAt: string;
            _count?: { samples: number };
          }>;
        };
      };
      const rows = body.data.datasets.map((d) => ({
        id: d.id,
        name: d.name,
        category: d.category,
        createdAt: d.createdAt,
        samples: d._count?.samples ?? 0,
      }));
      console.table(rows);
    } catch (e) {
      fail(e);
    }
  });

dataset
  .command('import')
  .argument('<file>')
  .option('--name <name>', 'dataset name')
  .option('--url <url>', 'API base URL')
  .action(async (file: string, opts: { name?: string; url?: string }) => {
    try {
      const u = baseUrl(opts);
      const content = fs.readFileSync(file, 'utf8');
      const ext = file.toLowerCase().split('.').pop();
      const format = ext === 'json' ? 'json' : 'csv';
      const name = opts.name ?? file.split(/[\\/]/).pop() ?? 'dataset';
      const created = (await api('POST', `${u}/api/datasets`, { name, description: '', category: '' })) as {
        data: { id: string };
      };
      const res = (await api('POST', `${u}/api/datasets/${created.data.id}/import`, { content, format })) as {
        data: { imported: number; errors: unknown[]; totalRows: number };
      };
      console.log(`Created dataset ${created.data.id}; imported ${res.data.imported}/${res.data.totalRows} rows (${res.data.errors.length} errors)`);
    } catch (e) {
      fail(e);
    }
  });

const run = program.command('run').description('Run commands');

run
  .command('create')
  .requiredOption('--dataset <id>', 'dataset id')
  .requiredOption('--config <file>', 'config JSON file')
  .option('--url <url>', 'API base URL')
  .action(async (opts: { dataset: string; config: string; url?: string }) => {
    try {
      const u = baseUrl(opts);
      const raw = fs.readFileSync(opts.config, 'utf8');
      const config = JSON.parse(raw);
      const name = `run-${Date.now()}`;
      const data = (await api('POST', `${u}/api/runs`, { name, datasetId: opts.dataset, config })) as {
        data: { run: { id: string } };
      };
      console.log(`Created run ${data.data.run.id}`);
    } catch (e) {
      if (e instanceof SyntaxError) {
        console.error(`VALIDATION_ERROR: invalid JSON config`);
        process.exit(2);
      }
      fail(e);
    }
  });

run
  .command('list')
  .option('--url <url>', 'API base URL')
  .action(async (opts: { url?: string }) => {
    try {
      const u = baseUrl(opts);
      const body = (await api('GET', `${u}/api/runs`)) as {
        data: {
          runs: Array<{
            id: string;
            name: string;
            status: string;
            dataset?: { name: string };
            createdAt: string;
            passedCount?: number;
            failedCount?: number;
          }>;
        };
      };
      const rows = body.data.runs.map((r) => ({
        id: r.id,
        name: r.name,
        status: r.status,
        dataset: r.dataset?.name ?? '',
        passed: r.passedCount ?? 0,
        failed: r.failedCount ?? 0,
        createdAt: r.createdAt,
      }));
      console.table(rows);
    } catch (e) {
      fail(e);
    }
  });

run
  .command('show')
  .argument('<id>')
  .option('--url <url>', 'API base URL')
  .action(async (id: string, opts: { url?: string }) => {
    try {
      const u = baseUrl(opts);
      const body = (await api('GET', `${u}/api/runs/${id}`)) as { data: unknown };
      console.log(JSON.stringify(body.data, null, 2));
    } catch (e) {
      fail(e);
    }
  });

run
  .command('export')
  .argument('<id>')
  .option('--format <format>', 'json or csv', 'json')
  .option('--out <file>', 'output file')
  .option('--url <url>', 'API base URL')
  .action(async (id: string, opts: { format?: string; out?: string; url?: string }) => {
    try {
      const u = baseUrl(opts);
      const res = await fetch(`${u}/api/runs/${id}/export`);
      if (!res.ok) {
        let code = 'HTTP_ERROR';
        let message = res.statusText;
        try {
          const j = (await res.json()) as { error?: { code?: string; message?: string } };
          if (j.error?.code) code = j.error.code;
          if (j.error?.message) message = j.error.message;
        } catch {
          // ignore
        }
        throw new Error(`${code}: ${message}`);
      }
      const text = await res.text();
      if (opts.out) {
        fs.writeFileSync(opts.out, text);
        console.log(`Saved to ${opts.out}`);
      } else {
        console.log(text);
      }
    } catch (e) {
      fail(e);
    }
  });

program.parseAsync(process.argv).catch((e) => fail(e));
