import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Button } from '../../../src/shared/components/Button';

describe('Button', () => {
  it('renderiza su contenido y dispara el evento de click', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Guardar</Button>);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('se deshabilita y bloquea el click mientras está cargando', () => {
    const onClick = vi.fn();
    render(
      <Button isLoading onClick={onClick}>
        Guardando
      </Button>
    );

    const button = screen.getByRole('button');
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(onClick).not.toHaveBeenCalled();
  });
});
