"use client";

/** Admin: disconnects one of a client's connections, after a confirmation. */
export function DisconnectButton({
  action,
  clientId,
  kind,
  label,
}: {
  action: (form: FormData) => Promise<void>;
  clientId: string;
  kind: string;
  label: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(`לנתק את ${label} ללקוח הזה? הפרטים שנשמרו לחיבור יימחקו, והכלים והאוטומציות שמשתמשים בו ייעצרו עד שיחברו מחדש.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="client_id" value={clientId} />
      <input type="hidden" name="kind" value={kind} />
      <button className="min-h-10 rounded-full bg-destructive-soft px-4 text-[14px] font-medium text-destructive">ניתוק</button>
    </form>
  );
}
