<script lang="ts">
  interface Props {
    /** What the number is, for screen readers. A field with a label of its own needs none. */
    label?: string | undefined;
    id?: string | undefined;
    /** The id of the attribute or skill, so that a value typed before the script runs isn't lost. */
    stat?: string | undefined;
    value: number;
    most: number;
    onSet: (value: number) => void;
  }
  /** A whole number of the reader's character to type, from 1 on. */
  const { label, id, stat, value, most, onSet }: Props = $props();
</script>

<!-- A wheel over a field in use would change its number instead of moving the page. Without focus it moves the page. -->
<input
  {id}
  type="number"
  data-stat={stat}
  aria-label={label}
  inputmode="numeric"
  min="1"
  max={most}
  {value}
  oninput={({ currentTarget }) => onSet(currentTarget.valueAsNumber)}
  onchange={({ currentTarget }) => {
    onSet(currentTarget.valueAsNumber);
    currentTarget.value = `${value}`;
  }}
  onwheel={({ currentTarget }) => currentTarget.blur()}
/>

<style>
  input {
    width: 100%;
    height: 2.75rem;
    padding: 0 var(--space-0) 0 var(--space-2);
    border: 1px solid var(--line-control);
    border-radius: 0;
    background: var(--ground);
    color: var(--ink);
    font: inherit;
    font-weight: 800;
  }
</style>
