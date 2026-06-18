import React from 'react';
import { cn } from '@/lib/utils';

interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  children: React.ReactNode;
}

export const Table: React.FC<TableProps> = ({ children, className, ...props }) => (
  <div className="w-full overflow-x-auto">
    <table className={cn('w-full border-collapse', className)} {...props}>
      {children}
    </table>
  </div>
);

export const TableHeader: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <thead className="bg-slate-900/40">{children}</thead>;

export const TableBody: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <tbody className="divide-y divide-slate-700/50">{children}</tbody>;

interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  children: React.ReactNode;
  hover?: boolean;
}

export const TableRow: React.FC<TableRowProps> = ({
  children,
  hover = true,
  className,
  ...props
}) => (
  <tr
    className={cn(
      hover && 'transition-colors hover:bg-slate-700/30',
      className
    )}
    {...props}
  >
    {children}
  </tr>
);

interface TableCellProps
  extends React.TdHTMLAttributes<HTMLTableCellElement> {
  children: React.ReactNode;
  isHeader?: boolean;
}

export const TableCell: React.FC<TableCellProps> = ({
  children,
  isHeader = false,
  className,
  ...props
}) => {
  const Tag = isHeader ? 'th' : 'td';
  return (
    <Tag
      className={cn(
        'px-4 py-3 text-left',
        isHeader
          ? 'text-xs font-semibold text-slate-400 uppercase tracking-wider'
          : 'text-sm text-slate-300',
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  );
};
