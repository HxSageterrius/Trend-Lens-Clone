import {
  Bell,
  Camera,
  Car,
  Compass,
  FileText,
  Hexagon,
  Home,
  Info,
  Lightbulb,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shirt,
  Sparkles,
  Star,
  TrendingUp,
  type LucideProps,
} from "lucide-react";

type IconProps = LucideProps;

export function BrandLogoIcon(props: IconProps) {
  return <Hexagon strokeWidth={2.1} {...props} className={`text-amber-500 fill-amber-100 ${props.className ?? ""}`} />;
}

export function HomeIcon(props: IconProps) {
  return <Home strokeWidth={1.8} {...props} />;
}

export function ExploreIcon(props: IconProps) {
  return <Compass strokeWidth={1.8} {...props} />;
}

export function CameraIcon(props: IconProps) {
  return <Camera strokeWidth={1.8} {...props} />;
}

export function TrendUpIcon(props: IconProps) {
  return <TrendingUp strokeWidth={1.8} {...props} />;
}

export function ReportsIcon(props: IconProps) {
  return <FileText strokeWidth={1.8} {...props} />;
}

export function GuideIcon(props: IconProps) {
  return <Info strokeWidth={1.8} {...props} />;
}

export function SettingsIcon(props: IconProps) {
  return <Settings strokeWidth={1.8} {...props} />;
}

export function SparkleIcon(props: IconProps) {
  return <Sparkles strokeWidth={1.8} {...props} />;
}

export function HangerIcon(props: IconProps) {
  return <Shirt strokeWidth={1.8} {...props} />;
}

export function CarIcon(props: IconProps) {
  return <Car strokeWidth={1.8} {...props} />;
}

export function SearchIcon(props: IconProps) {
  return <Search strokeWidth={1.8} {...props} />;
}

export function BellIcon(props: IconProps) {
  return <Bell strokeWidth={1.8} {...props} />;
}

export function LightbulbIcon(props: IconProps) {
  return <Lightbulb strokeWidth={1.85} {...props} className={`text-amber-500 ${props.className ?? ""}`} />;
}

export function ChatBubbleIcon(props: IconProps) {
  return <MessageSquare strokeWidth={1.8} {...props} />;
}

export function StarIcon(props: IconProps) {
  return <Star strokeWidth={1.8} {...props} />;
}

export function SidebarToggleIcon({
  collapsed = false,
  ...props
}: IconProps & { collapsed?: boolean }) {
  return collapsed ? (
    <PanelLeftOpen strokeWidth={1.8} {...props} />
  ) : (
    <PanelLeftClose strokeWidth={1.8} {...props} />
  );
}
