import { Plus } from "lucide-react";
import { cn } from "../../utils/cn";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";

export function AdminPage({ className, children }) {
  return <section className={cn("mx-auto w-full max-w-[96rem] min-w-0 px-4 pt-5 pb-8 sm:px-6 sm:pt-7 xl:px-8", className)}>{children}</section>;
}

export function AdminPageHeading({ title, description, actions, ref }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-gray-200 pb-4 sm:mb-6" ref={ref}>
      <div>
        <h1 className="text-2xl leading-tight font-bold tracking-tight text-gray-950 sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-600">{description}</p>}
      </div>
      {actions}
    </header>
  );
}

export function AdminAddButton({ onClick, children }) {
  return <Button onClick={onClick}><Plus aria-hidden="true" />{children}</Button>;
}

export function AdminPendingPage({ title, description, icon: Icon }) {
  return (
    <AdminPage>
      <AdminPageHeading title={title} />
      <Card className="flex min-h-44 items-center justify-center gap-3 p-6 text-center">
        <Icon aria-hidden="true" className="size-6 shrink-0 text-red-700" />
        <p className="text-sm text-gray-700">{description}</p>
      </Card>
    </AdminPage>
  );
}
