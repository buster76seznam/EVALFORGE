'use client'

import { cn } from '@/lib/cn'

interface StepperProps {
  steps: { label: string }[]
  currentStep: number
  className?: string
}

export function Stepper({ steps, currentStep, className }: StepperProps) {
  return (
    <div className={cn('flex items-center justify-center gap-2', className)}>
      {steps.map((step, index) => {
        const isActive = index === currentStep
        const isCompleted = index < currentStep
        return (
          <div key={index} className='flex items-center'>
            <div
              className={cn(
                'flex items-center justify-center w-8 h-8 rounded-full text-xs font-medium transition-colors',
                isActive
                  ? 'bg-accent text-white'
                  : isCompleted
                  ? 'bg-success text-white'
                  : 'bg-surface-2 border border-border text-text-muted'
              )}
            >
              {isCompleted ? '✓' : index + 1}
            </div>
            {index < steps.length - 1 && (
              <div
                className={cn(
                  'w-16 h-0.5 mx-2',
                  isCompleted ? 'bg-success' : 'bg-border'
                )}
              />
            )}
            <span
              className={cn(
                'hidden md:block text-xs font-medium',
                isActive ? 'text-accent' : 'text-text-muted'
              )}
            >
              {step.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}
