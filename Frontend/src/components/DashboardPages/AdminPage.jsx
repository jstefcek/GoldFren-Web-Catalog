import { Plus } from "lucide-react";
import { cn } from "../../utils/cn";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";
import PageHeading from "../ui/PageHeading";
import StatusPanel from "../ui/StatusPanel";

export function AdminPage({ className, children }) {
  return <section className={cn("mx-auto w-full max-w-[96rem] min-w-0 px-4 pt-5 pb-8 sm:px-6 sm:pt-7 xl:px-8", className)}>{children}</section>;
}

export function AdminPageHeading({ title, description, actions, ref }) {
  return <PageHeading variant="compact" title={title} description={description} actions={actions} ref={ref} className="mb-4" />;
}

export function AdminAddButton({ onClick, children }) {
  return <Button size="sm" className="h-auto min-h-9 max-w-full py-1.5 whitespace-normal" onClick={onClick}><Plus aria-hidden="true" />{children}</Button>;
}

export function AdminPendingPage({ title, description, icon }) {
  return (
    <AdminPage>
      <AdminPageHeading title={title} />
      <Card><StatusPanel icon={icon} description={description} /></Card>
    </AdminPage>
  );
}
