import {
	GamepadUiView,
	RequiredProps,
	TTButton,
	TVNode,
	UiViewProps,
} from '@efb/efb-api'
import { FSComponent } from '@microsoft/msfs-sdk'
import './SkipToBottomButton.scss'

interface SkipToBottomButtonProps
	extends RequiredProps<UiViewProps, 'appViewService'> {
	onClick: () => void
	isVisible: boolean
}

export class SkipToBottomButton extends GamepadUiView<
	HTMLDivElement,
	SkipToBottomButtonProps
> {
	public tabName: string = 'SkipToBottom'
	public render(): TVNode<HTMLDivElement> {
		return (
			<div
				class={`skip-to-bottom-button ${
					this.props.isVisible ? 'visible' : 'hidden'
				}`}
			>
				<TTButton
					key="SkipToBottom"
					callback={this.props.onClick}
					disabled={false}
					className="skip-button"
				>
					↑
				</TTButton>
			</div>
		)
	}
}
