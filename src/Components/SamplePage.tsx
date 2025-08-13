import {
	GamepadUiView,
	Incremental,
	RequiredProps,
	TTButton,
	TVNode,
	UiViewProps,
} from '@efb/efb-api'
import { FSComponent, Subject, Subscription } from '@microsoft/msfs-sdk'
import { TwitchService } from '../TwitchService'
import './SamplePage.scss'
import { SkipToBottomButton } from './SkipToBottomButton'

interface SamplePageProps extends RequiredProps<UiViewProps, 'appViewService'> {
	/** The page title */
	title: string

	/** The page background color */
	color: string
}

export class SamplePage extends GamepadUiView<HTMLDivElement, SamplePageProps> {
	public readonly tabName = SamplePage.name
	private twitchService = TwitchService.getInstance()
	private token = '3re9742tl69theunonqtl7p5rzaggk' // Replace with actual token
	private username = 'larrygopnik' // Replace with your actual username
	private defaultStreamer = 'mst3k' // Default starting streamer
	private chatMessages = Subject.create<string>('')
	private streamerName = Subject.create<string>(this.defaultStreamer)
	private streamerAvatar = Subject.create<string>('')
	private chatAreaRef = FSComponent.createRef<HTMLDivElement>()
	private streamerNameSubscription: Subscription | undefined
	private streamerAvatarSubscription: Subscription | undefined
	private channelEmotes = Subject.create<any[]>([])
	private userEmotes = Subject.create<any[]>([])
	private fontSize = Subject.create<number>(2) // Default font size in vh
	private fontSizeScale = Subject.create<number>(1) // Default scale
	private showSkipToBottomButton = Subject.create<boolean>(false) // Add this line

	public onAfterRender(): void {
		this.connectToDefaultStreamer()
		this.fetchEmotes()

		// Subscribe to streamerName changes to update the header
		this.streamerNameSubscription = this.streamerName.sub((newName) => {
			const headerElement = document.querySelector('.header h2')
			if (headerElement) {
				headerElement.textContent = `${newName}'s Chat`
			}
		})

		// Subscribe to streamerAvatar changes to update the avatar
		this.streamerAvatarSubscription = this.streamerAvatar.sub(
			(newAvatar) => {
				const avatarElement = document.querySelector('.header img')
				if (avatarElement) {
					;(avatarElement as HTMLImageElement).src = newAvatar
				}
			}
		) // <-- Fixed missing closing parenthesis

		const chatInput = document.getElementById(
			'chat-input'
		) as HTMLInputElement
		if (chatInput) {
			chatInput.addEventListener('keydown', this.handleKeyDown)
			chatInput.addEventListener('focus', this.handleFocus)
			chatInput.addEventListener('blur', this.handleBlur)
		}

		if (this.chatAreaRef.instance) {
			this.chatAreaRef.instance.addEventListener(
				'scroll',
				this.handleScroll
			)
		}

		this.fontSizeScale.sub((newScale) => {
			if (this.chatAreaRef.instance) {
				this.chatAreaRef.instance.style.setProperty(
					'--font-size-scale',
					newScale.toString()
				)
			}
		})
	}

	public render(): TVNode<HTMLDivElement> {
		return (
			<div
				ref={this.gamepadUiViewRef}
				class="sample-page"
				style={`--color: ${this.props.color}`}
			>
				<div class="header">
					<img
						src={this.streamerAvatar.get()}
						alt="Streamer Avatar"
					/>
					<h2>{this.streamerName.get()}'s Chat</h2>
				</div>

				<div class="content">
					<div class="streamer-container">
						<input
							id="streamer"
							type="text"
							onFocus={this.handleFocus}
							onBlur={this.handleBlur}
						/>
						<TTButton
							key="Change Streamer"
							callback={this.handleChangeStreamer}
							disabled={false}
							className="change-streamer-button"
						>
							Change Streamer
						</TTButton>
					</div>

					<div class="chat-area" ref={this.chatAreaRef}>
						{/* Chat messages will be displayed here */}
						<SkipToBottomButton
							appViewService={this.props.appViewService}
							onClick={this.handleSkipToBottom}
							isVisible={this.showSkipToBottomButton.get()}
						/>
					</div>

					<div class="chat-input-container">
						<input
							id="chat-input"
							type="text"
							onFocus={this.handleFocus}
							onBlur={this.handleBlur}
						/>
						<TTButton
							key="Chat"
							callback={this.handleSubmitChat}
							disabled={false}
							className="submit-chat-button"
						>
							Submit Chat
						</TTButton>
					</div>

					<div class="font-size-control">
						<Incremental
							value={this.fontSizeScale}
							step={0.1}
							min={1}
							max={10}
							onChange={this.handleFontSizeChange}
							firstIcon="minus"
							secondIcon="plus"
						/>
					</div>
				</div>
			</div>
		)
	}

	private async connectToDefaultStreamer() {
		try {
			const authResponse = await this.twitchService.getAuthToken(
				this.token
			)
			console.log('Authentication Response:', authResponse)

			if (authResponse.data && authResponse.data.length > 0) {
				const user = authResponse.data[0]
				console.log('Authenticated User:', user)
				console.log('User ID:', user.id)
				console.log('User Login:', user.login)
				console.log('User Display Name:', user.display_name)
				this.username = user.login // Update the username
			}
			const userInfo = await this.twitchService.getUserInfo(
				this.defaultStreamer,
				this.token
			)
			console.log('User Info:', userInfo)

			if (userInfo.data && userInfo.data.length > 0) {
				const streamer = userInfo.data[0]
				console.log('Streamer ID:', streamer.id)
				console.log('Streamer Login:', streamer.login)
				console.log('Streamer Display Name:', streamer.display_name)
				console.log('Streamer Avatar:', streamer.profile_image_url)

				// Update the header with the streamer's name and avatar
				this.streamerName.set(streamer.display_name)
				this.streamerAvatar.set(streamer.profile_image_url)

				// Connect to the chat
				this.twitchService.connectChat(
					this.username,
					this.token,
					this.defaultStreamer
				)
				if (this.twitchService.client) {
					this.twitchService.client.on(
						'message',
						this.handleChatMessage
					)
				}
			}

			// Fetch emotes after connecting to the chat
			await this.fetchEmotes()

			// Update the UI with the user info
		} catch (error) {
			console.error('Error authenticating with Twitch:', error)
		}
	}

	private async fetchEmotes() {
		try {
			const userInfo = await this.twitchService.getUserInfo(
				this.defaultStreamer,
				this.token
			)
			if (userInfo.data && userInfo.data.length > 0) {
				const streamer = userInfo.data[0]
				const broadcasterId = streamer.id // Use numeric broadcaster_id
				const channelEmotesResponse =
					await this.twitchService.getChannelEmotes(
						broadcasterId,
						this.token
					)
				this.channelEmotes.set(channelEmotesResponse.data)

				const userEmotesResponse =
					await this.twitchService.getUserEmotes(
						broadcasterId,
						this.token
					)
				this.userEmotes.set(userEmotesResponse.data)
			}
		} catch (error) {
			console.error('Error fetching emotes:', error)
		}
	}

	private handleChangeStreamer = async () => {
		const streamerName = (
			document.getElementById('streamer') as HTMLInputElement
		).value
		try {
			const authResponse = await this.twitchService.authenticate(
				this.token
			)
			console.log('Authentication Response:', authResponse)

			if (authResponse.data && authResponse.data.length > 0) {
				const user = authResponse.data[0]
				console.log('Authenticated User:', user)
				console.log('User ID:', user.id)
				console.log('User Login:', user.login)
				console.log('User Display Name:', user.display_name)
				this.username = user.login // Update the username
			}
			const userInfo = await this.twitchService.getUserInfo(
				streamerName,
				this.token
			)
			console.log('User Info:', userInfo)

			if (userInfo.data && userInfo.data.length > 0) {
				const streamer = userInfo.data[0]
				console.log('Streamer ID:', streamer.id)
				console.log('Streamer Login:', streamer.login)
				console.log('Streamer Display Name:', streamer.display_name)
				console.log('Streamer Avatar:', streamer.profile_image_url)

				// Update the header with the streamer's name and avatar
				this.streamerName.set(streamer.display_name)
				this.streamerAvatar.set(streamer.profile_image_url)

				// Clear the chat messages
				this.chatMessages.set('')

				// Disconnect from the previous chat
				if (this.twitchService.client) {
					this.twitchService.client.removeAllListeners('message')
					await this.twitchService.client.disconnect()
				}

				// Connect to the new chat
				this.twitchService.connectChat(
					this.username,
					this.token,
					streamerName
				)
				if (this.twitchService.client) {
					this.twitchService.client.on(
						'message',
						this.handleChatMessage
					)
				}

				// Update the defaultStreamer
				this.defaultStreamer = streamerName
			}

			// Update the UI with the user info
		} catch (error) {
			console.error('Error authenticating with Twitch:', error)
		}
	}

	private handleChatMessage = (
		channel: string,
		tags: any,
		message: string,
		self: boolean
	) => {
		const username = tags['display-name']
		const color = tags['color'] || '#FFFFFF' // Default to white if no color is provided

		// Process Twitch emotes
		if (tags.emotes) {
			const emoteKeys = Object.keys(tags.emotes)
			emoteKeys.forEach((emoteKey) => {
				const emotePositions = tags.emotes[emoteKey]
				// Process emotes in reverse order to avoid nested replacements
				emotePositions.reverse().forEach((position: string) => {
					const [start, end] = position.split('-').map(Number)
					const emoteText = message.substring(start, end + 1)
					const emoteImg = `<img src="https://static-cdn.jtvnw.net/emoticons/v2/${emoteKey}/default/dark/1.0" alt="${emoteText}" class="emote" />`
					message =
						message.substring(0, start) +
						emoteImg +
						message.substring(end + 1)
				})
			})
		}

		// Escape special characters to prevent XSS attacks
		const escapeHtml = (unsafe: string) => {
			return unsafe
				.replace(/&/g, '&amp;')
				.replace(/</g, '&lt;')
				.replace(/>/g, '&gt;')
				.replace(/"/g, '&quot;')
				.replace(/'/g, '&#039;')
		}

		const escapedMessage = escapeHtml(message)

		// Replace emote placeholders with actual images
		const emoteMessage = escapedMessage
			.replace(/&lt;img/g, '<img')
			.replace(/\/&gt;/g, '/>')

		const newMessage = `
          <div class="chat-message" style="font-size: ${this.fontSize.get()}vh;">
            <span class="username" style="color: ${color};">${username}:</span> <span class="message">${emoteMessage}</span>
          </div>
        `
		this.chatMessages.set(this.chatMessages.get() + newMessage)

		// Update the chat area with the new message
		if (this.chatAreaRef.instance) {
			this.chatAreaRef.instance.innerHTML = this.chatMessages.get()
			// Scroll to the bottom of the chat area
			this.chatAreaRef.instance.scrollTop =
				this.chatAreaRef.instance.scrollHeight
		}
	}

	private handleSubmitChat = () => {
		const chatInput = document.getElementById(
			'chat-input'
		) as HTMLInputElement
		const message = chatInput.value
		console.log(`Sending message: ${message}`)
		this.twitchService.sendMessage(this.defaultStreamer, message)

		// Clear the chat input
		chatInput.value = ''

		// Scroll to the bottom of the chat area after sending a message
		if (this.chatAreaRef.instance) {
			this.chatAreaRef.instance.scrollTop =
				this.chatAreaRef.instance.scrollHeight
		}
	}

	private handleFontSizeChange = (newValue: number) => {
		this.fontSizeScale.set(newValue)
	}

	private handleKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'Enter') {
			this.handleSubmitChat()
		}
	}

	private handleFocus = () => {
		window.addEventListener(
			'keydown',
			this.preventDefaultKeyActions,
			true
		)
	}

	private handleBlur = () => {
		window.removeEventListener(
			'keydown',
			this.preventDefaultKeyActions,
			true
		)
	}

	private preventDefaultKeyActions = (event: KeyboardEvent) => {
		event.stopPropagation()
	}

	private handleScroll = () => {
		// Handle scroll event
		console.log('Chat area scrolled')
	}

	private handleSkipToBottom = () => {
		if (this.chatAreaRef.instance) {
			this.chatAreaRef.instance.scrollTop =
				this.chatAreaRef.instance.scrollHeight
		}
	}

	public destroy(): void {
		super.destroy()
		if (this.streamerNameSubscription) {
			this.streamerNameSubscription.destroy()
		}
		if (this.streamerAvatarSubscription) {
			this.streamerAvatarSubscription.destroy()
		}
		const chatInput = document.getElementById(
			'chat-input'
		) as HTMLInputElement
		if (chatInput) {
			chatInput.removeEventListener('keydown', this.handleKeyDown)
			chatInput.removeEventListener('focus', this.handleFocus)
			chatInput.removeEventListener('blur', this.handleBlur)
		}
		if (this.chatAreaRef.instance) {
			this.chatAreaRef.instance.removeEventListener(
				'scroll',
				this.handleScroll
			)
		}
	}
}
