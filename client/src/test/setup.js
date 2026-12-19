import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Clear the rendered page after each test so tests don't affect each other
afterEach(() => {
  cleanup();
});