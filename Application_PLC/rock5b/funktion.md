# Melacs SEAS PLC — how it is meant to work

Melacs SEAS PLC is its own box with its own web page. Accounts for access from outside live in the same cloud service as the SEAS web. The user needs only a browser.

## Delivery

Each delivered plant is its own installation. On the local network you open the box address, log in with the password that came with the delivery, and change it at the first login. It works on a computer, a tablet and a phone without extra software, and it works when the internet is down.

## The program

The program lives in its own directory with its own services: the web page, the link to the board, and OpenPLC. Updates of DietPi, Cockpit or the system do not touch that directory, and Melacs is updated as its own package.

## Licence

OpenPLC starts only after the licence code from the delivery has been entered. The code is signed and checked on the box, so it is valid without contact with the cloud. It is the box's right to run the plant. It is not a user password.

## Access from outside

Access from other countries uses the SEAS web, which already has login on Vercel. The owner invites by email. The invited person creates a password and sees only the plants they were added to. The same person can have access to several boxes, and each box can have several users.

The box calls the cloud itself. The visitor's browser talks to the SEAS page, and the page reaches the right box that way. No port is opened in the customer's router, and no extra program is installed for the user.

## Permission

The default password applies only on the local network. From a distance you log in with the invited account.

The person who may only see values and the person who may operate the relays are two different permissions.

## What is in place

On the box there is the local web page, the login, the permissions for reading and for operating, and the licence check that must be done before OpenPLC starts. An owner account sits beside the delivery password and cannot be removed by the other accounts.

Changing the password at the first login, invitation through the SEAS web, and the call-out to the cloud are not built yet.
