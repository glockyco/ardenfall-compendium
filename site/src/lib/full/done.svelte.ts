import { onMount } from "svelte";

const KEY = "quests-done";
/** The addresses of the quests that the reader has ticked. This browser keeps them. */
let done = $state<readonly string[]>([]);
let isRead = $state(false);

const read = () => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    done = Array.isArray(saved) ? saved.filter((each) => typeof each === "string") : [];
  } catch {
    done = [];
  }
};

/** Reads the ticks once the page's script runs, and again when another tab changes them. */
export function useDone() {
  onMount(() => {
    read();
    isRead = true;
    const follow = ({ key }: StorageEvent) => key === KEY && read();
    addEventListener("storage", follow);
    return () => removeEventListener("storage", follow);
  });
  return {
    get isReady() {
      return isRead;
    },
    has: (quest: string) => done.includes(quest),
    toggle(quest: string) {
      // Another tab can have ticked something since.
      read();
      done = done.includes(quest) ? done.filter((each) => each !== quest) : [...done, quest];
      try {
        localStorage.setItem(KEY, JSON.stringify(done));
      } catch {
        // Without storage the tick holds until the page closes.
      }
    },
  };
}
