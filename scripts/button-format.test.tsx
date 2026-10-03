import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Plus } from 'lucide-react';
import { Button } from '../apps/web/src/components/ui/Button';

describe('Button Label Formatting Rule', () => {
  it('does not double up plus icon with a leading "+" in text label', () => {
    const markup = renderToStaticMarkup(
      <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />}>
        New
      </Button>,
    );

    expect(markup).not.toContain('+ +');
    expect(markup).toContain('New');
  });
});
