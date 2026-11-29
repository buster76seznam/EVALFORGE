import { Card, CardContent } from '@/components/ui/card'

export default function EvaluationDetailLoading() {
  return (
    <div className='space-y-6'>
      <div className='flex items-center gap-4'>
        <div className='h-10 bg-surface-2 rounded w-1/3' />
        <div className='h-10 bg-surface-2 rounded w-1/6' />
      </div>
      <Card className='h-40'>
        <CardContent className='flex flex-col gap-4'>
          <div className='h-4 bg-surface-2 rounded w-3/4' />
          <div className='h-4 bg-surface-2 rounded w-1/2' />
          <div className='h-4 bg-surface-2 rounded w-1/3' />
          <div className='h-4 bg-surface-2 rounded w-1/4' />
        </CardContent>
      </Card>
      <Card className='h-60'>
        <CardContent className='flex flex-col gap-4'>
          <div className='h-4 bg-surface-2 rounded w-3/4' />
          <div className='h-32 bg-surface-2 rounded' />
        </CardContent>
      </Card>
      <Card className='h-80'>
        <CardContent className='flex flex-col gap-4'>
          <div className='h-4 bg-surface-2 rounded w-3/4' />
          <div className='h-4 bg-surface-2 rounded w-1/2' />
          <div className='h-4 bg-surface-2 rounded w-1/3' />
          <div className='h-4 bg-surface-2 rounded w-1/4' />
          <div className='h-32 bg-surface-2 rounded' />
        </CardContent>
      </Card>
      <Card className='h-60'>
        <CardContent className='flex flex-col gap-4'>
          <div className='h-4 bg-surface-2 rounded w-3/4' />
          <div className='h-32 bg-surface-2 rounded' />
        </CardContent>
      </Card>
      <div className='h-80 bg-surface-2 rounded' />
    </div>
  )
}
