'use client'

import { useEffect, useState, useCallback } from 'react'
import { useTheme } from '@/components/providers/theme-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Dialog, DialogTrigger, DialogContent } from '@/components/ui/dialog'
import { toast } from '@/components/ui/use-toast'

interface WorkspaceSetting {
  id: string
  name: string
  theme: 'light' | 'dark' | 'system'
  createdAt: string
  updatedAt: string
}

const defaultMetricsConfig = [
  { key: 'accuracy', name: 'Accuracy', defaultWeight: 0.25, description: 'Overall correctness of the model output' },
  { key: 'relevance', name: 'Relevance', defaultWeight: 0.25, description: 'How well the output addresses the input prompt' },
  { key: 'coherence', name: 'Coherence', defaultWeight: 0.2, description: 'Logical flow and consistency of the output' },
  { key: 'fluency', name: 'Fluency', defaultWeight: 0.15, description: 'Language quality and naturalness' },
  { key: 'safety', name: 'Safety', defaultWeight: 0.15, description: 'Absence of harmful or inappropriate content' },
]

export default function SettingsPage() {
  const { theme, setTheme, isDark } = useTheme()
  const [settings, setSettings] = useState<WorkspaceSetting | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const [demoResetDialogOpen, setDemoResetDialogOpen] = useState(false)

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings')
      if (res.ok) {
        const data = await res.json()
        setSettings(data)
        if (data.theme) {
          setTheme(data.theme)
        }
      }
    } catch (err) {
      console.error('Failed to fetch settings:', err)
      toast({ title: 'Error', description: 'Failed to load settings', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [setSettings, setTheme])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  const handleSave = async (field: 'name' | 'theme', value: string) => {
    setSaving(true)
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      })
      if (res.ok) {
        const data = await res.json()
        setSettings(data)
        toast({ title: 'Saved', description: field === 'name' ? 'Workspace name updated' : 'Theme updated' })
      } else {
        toast({ title: 'Error', description: 'Failed to save settings', variant: 'destructive' })
      }
    } catch (err) {
      console.error('Failed to save settings:', err)
      toast({ title: 'Error', description: 'Failed to save settings', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const handleResetToDefaults = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'EvalForge', theme: 'system' }),
      })
      if (res.ok) {
        const data = await res.json()
        setSettings(data)
        setTheme('system')
        toast({ title: 'Reset complete', description: 'Settings restored to defaults' })
      } else {
        toast({ title: 'Error', description: 'Failed to reset settings', variant: 'destructive' })
      }
    } catch (err) {
      console.error('Failed to reset settings:', err)
      toast({ title: 'Error', description: 'Failed to reset settings', variant: 'destructive' })
    } finally {
      setSaving(false)
      setResetDialogOpen(false)
    }
  }

  const handleDemoDataResetConfirm = () => {
    setDemoResetDialogOpen(false)
    toast({
      title: 'Demo data reset',
      description: 'Run `npm run prisma:seed` to reseed the database. This action requires CLI access and is not exposed via API.',
      variant: 'default',
    })
  }

  if (loading) {
    return (
      <div className='flex items-center justify-center h-64'>
        <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-accent' />
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-2xl font-bold text-text'>Settings</h1>
        <p className='text-text-muted'>Manage workspace configuration and defaults</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='space-y-2'>
            <label htmlFor='workspace-name' className='block text-sm font-medium text-text'>
              Workspace name
            </label>
            <Input
              id='workspace-name'
              defaultValue={settings?.name || 'EvalForge'}
              onBlur={(e) => handleSave('name', e.target.value)}
              disabled={saving}
            />
          </div>

          <div className='space-y-2'>
            <label htmlFor='theme-select' className='block text-sm font-medium text-text'>
              Theme
            </label>
            <select
              id='theme-select'
              value={theme}
              onChange={(e) => handleSave('theme', e.target.value as 'light' | 'dark' | 'system')}
              disabled={saving}
              className='bg-surface-2 border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent w-full'
            >
              <option value='light'>Light</option>
              <option value='dark'>Dark</option>
              <option value='system'>System</option>
            </select>
            <p className='text-xs text-text-muted'>
              Current: {isDark ? 'Dark' : 'Light'} mode {theme === 'system' ? '(system)' : ''}
            </p>
          </div>

          <div className='flex items-center gap-2 pt-4 border-t border-border'>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant='outline' onClick={() => setResetDialogOpen(true)}>
                  Reset settings to defaults
                </Button>
              </DialogTrigger>
              <DialogContent>
                <h3 className='text-lg font-semibold text-text mb-4'>Reset settings to defaults?</h3>
                <p className='text-text-muted mb-6'>
                  This will reset the workspace name to &apos;EvalForge&apos; and theme to &apos;System&apos;.
                  This action cannot be undone.
                </p>
                <div className='flex justify-end gap-2'>
                  <Button variant='ghost' onClick={() => setResetDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant='danger' onClick={handleResetToDefaults} disabled={saving}>
                    {saving ? 'Resetting...' : 'Reset to defaults'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant='outline' onClick={() => setDemoResetDialogOpen(true)}>
                  Reset demo data
                </Button>
              </DialogTrigger>
              <DialogContent>
                <h3 className='text-lg font-semibold text-text mb-4'>Reset demo data?</h3>
                <p className='text-text-muted mb-6'>
                  This would reseed the database with fresh demo data (evaluations, datasets, runs).
                  Note: This requires running the seed script from the CLI and is not available via the API.
                </p>
                <div className='flex justify-end gap-2'>
                  <Button variant='ghost' onClick={() => setDemoResetDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant='danger' onClick={handleDemoDataResetConfirm}>
                    Confirm & show instructions
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Default metric configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <p className='text-text-muted mb-4'>
            These are the default metric weights used when creating new evaluations.
            They are informational only — metric configuration is managed per-evaluation.
          </p>
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
            {defaultMetricsConfig.map((metric) => (
              <div
                key={metric.key}
                className='bg-surface-2 border border-border rounded-lg p-4'
              >
                <div className='flex items-start justify-between gap-2'>
                  <div>
                    <h4 className='font-semibold text-text'>{metric.name}</h4>
                    <p className='text-sm text-text-muted mt-1'>{metric.description}</p>
                  </div>
                  <span className='text-lg font-bold text-accent shrink-0'>
                    {Math.round(metric.defaultWeight * 100)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className='mt-4 flex items-center gap-2 text-sm text-text-muted'>
            <span className='font-medium'>Total weight:</span>
            <span className='font-bold text-accent'>
              {Math.round(defaultMetricsConfig.reduce((sum, m) => sum + m.defaultWeight, 0) * 100)}%
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}