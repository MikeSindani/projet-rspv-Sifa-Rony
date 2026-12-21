import type { ComponentProps } from 'react'

function classes(base: string, extra?: string) {
  return extra ? `${base} ${extra}` : base
}

export function Table({ className, ...props }: ComponentProps<'table'>) {
  return <div data-slot="table-container" className="relative w-full overflow-x-auto">
    <table data-slot="table" className={classes('w-full caption-bottom text-sm', className)} {...props}/>
  </div>
}
export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return <thead data-slot="table-header" className={classes('[&_tr]:border-b', className)} {...props}/>
}
export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return <tbody data-slot="table-body" className={classes('[&_tr:last-child]:border-0', className)} {...props}/>
}
export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return <tr data-slot="table-row" className={classes('border-b border-[#ede6e7] transition-colors hover:bg-[#faf4f5]', className)} {...props}/>
}
export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return <th data-slot="table-head" className={classes('h-10 px-3 text-left align-middle text-xs font-medium text-[#7b6e71] whitespace-nowrap', className)} {...props}/>
}
export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td data-slot="table-cell" className={classes('p-3 align-middle', className)} {...props}/>
}
