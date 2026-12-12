import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SearchForm({
  initial,
  limit,
}: {
  initial: string;
  limit: number;
}) {
  const choices = [10, 25, 40];
  if (!choices.includes(limit)) choices.push(limit);
  choices.sort((a, b) => a - b);

  return (
    <form action="/" method="get" className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
      <label className="grid gap-1.5">
        <span className="text-sm text-muted-foreground">Subreddit</span>
        <span className="flex h-11 items-center rounded-lg border border-input bg-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40">
          <span className="pl-3 text-muted-foreground" aria-hidden>
            r/
          </span>
          <Input
            name="r"
            defaultValue={initial}
            placeholder="MUD"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-full border-0 bg-transparent px-2 shadow-none focus-visible:ring-0 md:text-base"
          />
        </span>
      </label>
      <label className="grid gap-1.5">
        <span className="text-sm text-muted-foreground">Posts</span>
        <select
          name="n"
          defaultValue={String(limit)}
          className="h-11 rounded-lg border border-input bg-card px-3 text-base text-foreground"
        >
          {choices.map((choice) => (
            <option key={choice} value={choice}>
              {choice}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" size="lg" className="h-11 px-4 text-base">
        Show posts
      </Button>
      <p className="text-sm text-muted-foreground sm:col-span-3">
        One name, or several separated by spaces, + signs, or commas. You can also paste an old{" "}
        <span className="whitespace-nowrap">reddit.com/r/name/.rss</span> address.
      </p>
    </form>
  );
}
