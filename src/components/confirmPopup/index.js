import {
  confirmPopup as primeConfirmPopup,
  ConfirmPopup as PrimeConfirmPopup,
} from "primereact/confirmpopup"

import { withOverlayScrolling } from "../../utils"

const ConfirmPopup = withOverlayScrolling(PrimeConfirmPopup, { hide: true })

const confirmPopup = ({
  target,
  message,
  rejectLabel,
  acceptLabel,
  icon,
  rejectClassName,
  acceptClassName,
  className,
  style,
  footer,
  onShow,
  onHide,
  accept,
  reject,
}) => {
  const params = {
    target,
    message,
    rejectLabel,
    acceptLabel,
    icon,
    rejectClassName,
    acceptClassName,
    className,
    style,
    footer,
    onShow,
    onHide,
    accept,
    reject,
    dismissable: true,
  }

  return primeConfirmPopup(params)
}

export {
  confirmPopup,
  ConfirmPopup,
}
