import { Image } from '@/components/ui/image';
import andes from '@/components/silicon/art/andes.svg?url';
import bio from '@/components/silicon/art/bio.svg?url';
import latam from '@/components/silicon/art/latam.svg?url';
import agro from '@/components/silicon/art/agro.svg?url';
import orbital from '@/components/silicon/art/orbital.svg?url';
import lya from '@/components/silicon/art/lya.svg?url';
import alfi from '@/components/silicon/art/alfi.svg?url';
import robot from '@/components/silicon/art/robot.svg?url';
const assets = { andes, bio, latam, agro, orbital, lya, alfi, robot };
export default function Artwork({ kind, alt = '', className = '' }) {
  return <Image src={assets[kind]} alt={alt} className={className} draggable={false} />;
}