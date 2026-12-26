import MCI from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { sc } from './scale';

/** Material icons that grow with the tablet layout. */
export default function Icon({ size = 24, ...rest }: ComponentProps<typeof MCI>) {
  return <MCI size={sc(size)} {...rest} />;
}
