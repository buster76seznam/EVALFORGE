import { getDashboardStats } from '@/server/queries'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatCard } from '@/components/stat-card'
import { ScoreTrendChart } from '@/components/score-trend-chart'

const countFormat = new Intl.NumberFormat('en-US')
const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const scoreFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default async function OverviewPage() {
  const stats = await getDashboardStats()

  const { datasetCount, runCount, averageScore, passRate, recentRuns, scoreTrend } = stats

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">EvalForge</h1>
          <p className="text-sm text-text-muted">AI Evaluation Workbench</p>
        </div>
        <div className="flex gap-2">
          <Link href="/datasets/new" className="px-3 py-2 text-sm rounded-md bg-accent text-white hover:bg-accent-hover">
            Import dataset
          </Link>
          <Link href="/evaluations/new" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
            Create evaluation
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Datasets" value={countFormat.format(datasetCount)} subtitle="Datasets in workspace" />
        <StatCard title="Evaluation runs" value={countFormat.format(runCount)} subtitle="Total runs" />
        <StatCard title="Average score" value={percentFormat.format(averageScore)} subtitle="Mean score across completed runs" />
        <StatCard title="Pass rate" value={percentFormat.format(passRate)} subtitle="Passed samples over total samples" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Recent runs</CardTitle>
            </CardHeader>
            <CardContent>
              {recentRuns.length === 0 ? (
                <div className="py-8 text-center text-text-muted">
                  No evaluation runs yet. Create a dataset and run an evaluation.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead className="text-right">Dataset</TableHead>
                        <TableHead className="text-right">Status</TableHead>
                        <TableHead className="text-right">Score</TableHead>
                        <TableHead className="text-right">Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentRuns.map((run) => (
                        <TableRow key={run.id}>
                          <TableCell>{run.name}</TableCell>
                          <TableCell className="text-text-muted text-right">{run.dataset?.name ?? '-'}</TableCell>
                          <TableCell className="text-right">
                            <Badge variant={run.status === 'completed' ? 'success' : 'default'}>
                              {run.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">{scoreFormat.format(run.meanScore)}</TableCell>
                          <TableCell className="text-right text-text-muted">
                            {formatDistanceToNow(new Date(run.createdAt), { addSuffix: true })}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <section>
          <Card>
            <CardHeader>
              <CardTitle>Score trend</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {scoreTrend.length === 0 ? (
                <div className="h-[240px] flex items-center justify-center text-text-muted">
                  No scored runs yet.
                </div>
              ) : (
                <ScoreTrendChart data={scoreTrend} />
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  )
}

