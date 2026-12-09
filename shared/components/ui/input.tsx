import { markTouchOnInput } from '@/shared/components/dismiss-keyboard-on-tap';
import { cn } from '@/shared/lib/utils';
import { Platform, TextInput } from 'react-native';

function Input({
  className,
  onTouchEnd,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  return (
    <TextInput
      // A minimum height, not a fixed one: at a large font size the text is
      // taller than the field, and a fixed height cut it off (TODO B47). At the
      // normal size a field is exactly as tall as before, 48.
      className={cn(
        'border-input-edge bg-muted placeholder:text-muted-foreground min-h-12 w-full flex-row items-center rounded-2xl border px-4 font-sans text-base',
        'focus:border-ring',
        // The focus ring on web only. On Android it draws nothing, and adding
        // it as the field gets focus reset the field's padding, so typed text
        // sat against the left edge (TODO B48).
        Platform.select({ web: 'focus:ring-ring focus:ring-2' }),
        props.editable === false &&
          cn(
            'opacity-60',
            Platform.select({
              web: 'disabled:pointer-events-none disabled:cursor-not-allowed',
            }),
          ),
        className,
      )}
      onTouchEnd={(event) => {
        markTouchOnInput();
        onTouchEnd?.(event);
      }}
      {...props}
    />
  );
}

export { Input };
