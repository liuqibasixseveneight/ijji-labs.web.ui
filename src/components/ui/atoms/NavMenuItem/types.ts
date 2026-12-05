export interface NavMenuItemLink {
    label: string;
    to: string;
    num: string;
    description: string;
    /** False keeps the row current on the pages beneath it too (/deletion-requests/:id). */
    end?: boolean;
}

export interface NavMenuItemProps {
    link: NavMenuItemLink;
    onHover: () => void;
    onLeave: () => void;
    setIsOpen: (open: boolean) => void;
}
