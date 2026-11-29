'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { apiFetch, Dataset } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { toast, useToast } from '@/components/ui/use-toast'

interface CreateDatasetRequest {
  name: string
  description?: string
  category?: string
}


export default function CreateDatasetPage() {
  const router = useRouter()
  const { toasts } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState<CreateDatasetRequest>({
    name: '',
    description: '',
    category: '',
  })
  const [errors, setErrors] = useState<Partial<CreateDatasetRequest>>({})

  const validateForm = (): boolean => {
    const newErrors: Partial<CreateDatasetRequest> = {}
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!validateForm()) return

    setIsLoading(true)
    try {
      const response = await apiFetch<Dataset>('/api/datasets', {
        method: 'POST',
        body: JSON.stringify(formData),
      })
      toast({ title: 'Success', description: 'Dataset created successfully', variant: 'default' })
      router.push(`/datasets/${response.id}`)
      router.refresh()
    } catch (err) {
      const error = err as Error & { code?: string; details?: unknown }
      toast({
        title: 'Error',
        description: error.message ?? 'Failed to create dataset',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name as keyof CreateDatasetRequest]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }))
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/datasets" className="px-3 py-2 text-sm rounded-md border border-border text-text hover:bg-surface-2">
          Back to datasets
        </Link>
        <h1 className="text-2xl font-bold text-text">Create dataset</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New dataset</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="name" className="block text-sm font-medium text-text">
                Name <span className="text-accent">*</span>
              </label>
              <Input
                id="name"
                name="name"
                type="text"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter dataset name"
                disabled={isLoading}
                className={errors.name ? 'border-danger' : ''}
              />
              {errors.name && <p className="text-sm text-danger">{errors.name}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="description" className="block text-sm font-medium text-text">
                Description
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Optional description"
                disabled={isLoading}
                className="w-full bg-surface-2 border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent resize-y min-h-[80px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="category" className="block text-sm font-medium text-text">
                Category
              </label>
              <Input
                id="category"
                name="category"
                type="text"
                value={formData.category}
                onChange={handleChange}
                placeholder="Optional category"
                disabled={isLoading}
              />
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">
                {isLoading ? 'Creating...' : 'Create dataset'}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.push('/datasets')} disabled={isLoading}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-md shadow-lg text-sm ${
              t.variant === 'destructive' ? 'bg-destructive text-white' : 'bg-surface border border-border text-text'
            }`}
          >
            {t.title && <div className="font-medium">{t.title}</div>}
            {t.description && <div>{t.description}</div>}
          </div>
        ))}
      </div>
    </div>
  )
}