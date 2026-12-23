declare global {
  namespace App {
    interface PageData {
      /** Where the pictures on the page come from. The footer shows it. */
      credit?: string | undefined;
    }
  }
}

export {};
