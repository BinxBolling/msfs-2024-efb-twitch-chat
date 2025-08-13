import axios from 'axios'
import dotenv from 'dotenv'
import tmi from 'tmi.js'

dotenv.config()

const CLIENT_ID = process.env.CLIENT_ID
const CLIENT_SECRET = process.env.CLIENT_SECRET
const BASE_URL = 'https://api.twitch.tv/helix'
const TOKEN_URL = 'https://id.twitch.tv/oauth2/token'
const DEVICE_CODE_URL = 'https://id.twitch.tv/oauth2/device/code'

export class TwitchService {
	[x: string]: any
	private static instance: TwitchService
	public client: tmi.Client | null = null
	private token: string | null = null
	private username: string | null = null

	private constructor() {}

	public static getInstance(): TwitchService {
		if (!TwitchService.instance) {
			TwitchService.instance = new TwitchService()
		}
		return TwitchService.instance
	}

	public setToken(token: string): void {
		this.token = token
	}

	public setUsername(username: string): void {
		this.username = username
	}

	public async authenticateWithDeviceCode(): Promise<void> {
		try {
			const deviceCodeResponse = await axios.post(
				DEVICE_CODE_URL,
				null,
				{
					params: {
						client_id: CLIENT_ID,
						client_secret: CLIENT_SECRET,
						scope: 'chat:read chat:edit',
					},
				}
			)

			const { device_code, user_code, verification_uri_complete } =
				deviceCodeResponse.data

			console.log(
				`Please authorize the application by visiting: ${verification_uri_complete} and entering the code: ${user_code}`
			)

			let tokenResponse
			while (!tokenResponse) {
				try {
					await new Promise((resolve) =>
						setTimeout(resolve, 5000)
					) // Poll every 5 seconds
					tokenResponse = await axios.post(TOKEN_URL, null, {
						params: {
							client_id: CLIENT_ID,
							client_secret: CLIENT_SECRET,
							grant_type:
								'urn:ietf:params:oauth:grant-type:device_code',
							device_code: device_code,
						},
					})
				} catch (error) {
					if (
						axios.isAxiosError(error) &&
						error.response &&
						error.response.status === 400
					) {
						const errorDescription =
							error.response.data.error_description
						if (
							errorDescription ===
								'authorization_pending' ||
							errorDescription === 'slow_down'
						) {
							continue
						} else {
							throw error
						}
					} else {
						throw error
					}
				}
			}

			this.token = tokenResponse.data.access_token
			console.log('Successfully authenticated with Twitch')
		} catch (error) {
			console.error(
				'Error authenticating with Twitch using device code:',
				error
			)
			throw error
		}
	}

	public async getUserInfo(username: string, token: string): Promise<any> {
		try {
			const response = await axios.get(`${BASE_URL}/users`, {
				params: {
					login: username,
				},
				headers: {
					Authorization: `Bearer ${token}`,
					'Client-ID': CLIENT_ID,
				},
			})
			return response.data
		} catch (error) {
			console.error('Error fetching user info:', error)
			throw error
		}
	}

	public async getChannelEmotes(
		broadcasterId: string,
		token: string
	): Promise<any> {
		try {
			const response = await axios.get(
				`${BASE_URL}/chat/emotes?broadcaster_id=${broadcasterId}`,
				{
					headers: {
						Authorization: `Bearer ${token}`,
						'Client-ID': CLIENT_ID,
					},
				}
			)
			return response.data
		} catch (error) {
			console.error('Error fetching channel emotes:', error)
			throw error
		}
	}

	public async getUserEmotes(
		broadcasterId: string,
		token: string
	): Promise<any> {
		try {
			const response = await axios.get(
				`${BASE_URL}/chat/emotes?broadcaster_id=${broadcasterId}`,
				{
					headers: {
						Authorization: `Bearer ${token}`,
						'Client-ID': CLIENT_ID,
					},
				}
			)
			return response.data
		} catch (error) {
			console.error('Error fetching user emotes:', error)
			throw error
		}
	}

	public connectChat(
		username: string,
		token: string,
		channel: string
	): void {
		this.client = new tmi.Client({
			identity: {
				username: username,
				password: `oauth:${token}`,
			},
			channels: [channel],
			connection: {
				reconnect: true,
				secure: true,
			},
		})

		this.client.on('connected', (address, port) => {
			console.log(`Connected to Twitch chat at ${address}:${port}`)
		})

		this.client.on('disconnected', (reason) => {
			console.error(`Disconnected from Twitch chat: ${reason}`)
		})

		this.client.on('message', (channel, tags, message, self) => {
			console.log(`[${channel}] ${tags['display-name']}: ${message}`)
		})

		this.client.connect().catch((error) => {
			console.error('Error connecting to Twitch chat:', error)
		})
	}

	public sendMessage(channel: string, message: string): void {
		if (this.client && this.client.readyState() === 'OPEN') {
			console.log(`Sending message to ${channel}: ${message}`)
			this.client.say(channel, message).catch(console.error)
		} else {
			console.error('TMI client is not connected.')
		}
	}
}
